import {
  isLicenseAllowed,
  type LicensePolicy,
} from "#/scripts/audit/license-policy.ts";
import { findLockedPackages } from "#/scripts/audit/nuget-packages.ts";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const LOCATE_PACKAGES = [
  "nuget",
  "locals",
  "global-packages",
  "--list",
  "--force-english-output",
] as const;

const PACKAGES_DIRECTORY = /^global-packages: (?<directory>.+)$/mu;

const LICENSE_EXPRESSION =
  /<license\s+type="expression"[^>]*>(?<expression>[^<]+)<\/license>/u;

const LICENSE_URL = /<licenseUrl>(?<url>[^<]+)<\/licenseUrl>/u;

function locatePackages(repositoryDirectory: string): string {
  const { stdout, stderr } = spawnSync("dotnet", LOCATE_PACKAGES, {
    cwd: join(repositoryDirectory, "backend"),
    encoding: "utf8",
  });
  const directory = PACKAGES_DIRECTORY.exec(stdout)?.groups?.["directory"];

  if (directory === undefined) {
    throw new Error(`NuGet packages not found: ${stdout}${stderr}`);
  }

  return directory.trim();
}

function readLicense(
  packagesDirectory: string,
  key: string,
  { licenseUrls }: LicensePolicy,
): string {
  const [name] = key.split("/");
  const specification = readFileSync(
    join(packagesDirectory, key, `${String(name)}.nuspec`),
    "utf8",
  );
  const expression =
    LICENSE_EXPRESSION.exec(specification)?.groups?.["expression"];
  const url = LICENSE_URL.exec(specification)?.groups?.["url"];

  return expression?.trim() ?? licenseUrls[url ?? ""] ?? url ?? "UNKNOWN";
}

export function findForbiddenNuGetLicenses(
  repositoryDirectory: string,
  policy: LicensePolicy,
): readonly string[] {
  const allowedLicenses = new Set(policy.licenses);
  const packagesDirectory = locatePackages(repositoryDirectory);

  return findLockedPackages(repositoryDirectory)
    .map((key) => ({
      key,
      license: readLicense(packagesDirectory, key, policy),
    }))
    .filter(({ license }) => !isLicenseAllowed(license, allowedLicenses))
    .map(({ key, license }) => `nuget: ${key} (${license})`);
}
