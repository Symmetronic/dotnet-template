import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";

const REGISTRATIONS_URL =
  "https://api.nuget.org/v3/registration5-gz-semver2" as const;

const EXCEPTIONS_FILE = "backend/package-age-exceptions.json";

const MINIMUM_AGE_IN_DAYS = 7;

const MILLISECONDS_PER_DAY = 86_400_000;

const lockFile = z.object({
  dependencies: z.record(
    z.string(),
    z.record(
      z.string(),
      z.discriminatedUnion("type", [
        z.object({ type: z.literal("Project") }),
        z.object({
          type: z.enum(["CentralTransitive", "Direct", "Transitive"]),
          resolved: z.string(),
        }),
      ]),
    ),
  ),
});

const exceptions = z.array(
  z.strictObject({ package: z.string(), version: z.string() }),
);

const registration = z.object({ catalogEntry: z.url() });

const catalogEntry = z.object({ created: z.coerce.date() });

function readJson(file: string): unknown {
  return JSON.parse(readFileSync(file, "utf8"));
}

function packageKey(name: string, version: string): string {
  return `${name}/${version}`.toLowerCase();
}

function findLockedPackages(repositoryDirectory: string): ReadonlySet<string> {
  const files = globSync("backend/**/packages.lock.json", {
    cwd: repositoryDirectory,
  });

  if (files.length === 0) {
    throw new Error("No packages.lock.json found.");
  }

  return new Set(
    files
      .map((file) => lockFile.parse(readJson(join(repositoryDirectory, file))))
      .flatMap(({ dependencies }) => Object.values(dependencies))
      .flatMap((packages) => Object.entries(packages))
      .flatMap(([name, dependency]) =>
        dependency.type === "Project"
          ? []
          : [packageKey(name, dependency.resolved)],
      ),
  );
}

async function fetchJson(url: string): Promise<unknown> {
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`${url} answered with status ${String(response.status)}.`);
  }

  return response.json();
}

async function fetchCreationDate(key: string): Promise<Date> {
  const leaf = registration.parse(
    await fetchJson(`${REGISTRATIONS_URL}/${key}.json`),
  );

  return catalogEntry.parse(await fetchJson(leaf.catalogEntry)).created;
}

export async function findPackagesBelowMinimumAge(
  repositoryDirectory: string,
): Promise<readonly string[]> {
  const exemptPackages = new Set(
    exceptions
      .parse(readJson(join(repositoryDirectory, EXCEPTIONS_FILE)))
      .map((exception) => packageKey(exception.package, exception.version)),
  );
  const newestAllowedDate = new Date(
    Date.now() - MINIMUM_AGE_IN_DAYS * MILLISECONDS_PER_DAY,
  );
  const packages = [...findLockedPackages(repositoryDirectory)].filter(
    (key) => !exemptPackages.has(key),
  );
  const creationDates = await Promise.all(packages.map(fetchCreationDate));

  return packages.flatMap((key, index) => {
    const created = creationDates[index];

    return created !== undefined && created <= newestAllowedDate
      ? []
      : [
          `${key} was published less than ${String(MINIMUM_AGE_IN_DAYS)} days ago (${String(created?.toISOString())}).`,
        ];
  });
}
