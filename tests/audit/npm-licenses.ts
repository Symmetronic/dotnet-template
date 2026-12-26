import {
  isLicenseAllowed,
  type LicensePolicy,
} from "#/audit/license-policy.ts";
import { NPM_PACKAGE_DIRECTORIES } from "#/utils/npm-packages.ts";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";

const LOCK_FILE = "package-lock.json";

const INSTALLATION_DIRECTORY = "node_modules/";

const lockFile = z.object({
  packages: z.record(
    z.string(),
    z.object({
      name: z.string().optional(),
      license: z.string().optional(),
    }),
  ),
});

function packageName(path: string): string {
  return path.slice(
    path.lastIndexOf(INSTALLATION_DIRECTORY) + INSTALLATION_DIRECTORY.length,
  );
}

export function findForbiddenNpmLicenses(
  repositoryDirectory: string,
  policy: LicensePolicy,
): readonly string[] {
  const allowedLicenses = new Set(policy.licenses);

  return NPM_PACKAGE_DIRECTORIES.flatMap((packageDirectory) => {
    const file = join(packageDirectory, LOCK_FILE);
    const { packages } = lockFile.parse(
      JSON.parse(readFileSync(join(repositoryDirectory, file), "utf8")),
    );

    return Object.entries(packages)
      .filter(([path]) => path !== "")
      .map(([path, { name = packageName(path), license = "UNKNOWN" }]) => ({
        name,
        license,
      }))
      .filter(
        ({ name, license }) =>
          !isLicenseAllowed(license, allowedLicenses) &&
          policy.packageExceptions[name] !== license,
      )
      .map(({ name, license }) => `${file}: ${name} (${license})`);
  });
}
