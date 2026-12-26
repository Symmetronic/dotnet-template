import { readLicensePolicy } from "#/audit/license-policy.ts";
import { findForbiddenNpmLicenses } from "#/audit/npm-licenses.ts";
import { findForbiddenNuGetLicenses } from "#/audit/nuget-licenses.ts";
import { REPOSITORY_DIRECTORY } from "#/utils/repository-directory.ts";

const [, , repositoryDirectory = REPOSITORY_DIRECTORY] = process.argv;

const policy = readLicensePolicy(repositoryDirectory);

const forbiddenLicenses = [
  ...findForbiddenNpmLicenses(repositoryDirectory, policy),
  ...findForbiddenNuGetLicenses(repositoryDirectory, policy),
];

for (const forbiddenLicense of forbiddenLicenses) {
  process.stderr.write(
    `License not in allowed-licenses.json: ${forbiddenLicense}\n`,
  );
}

process.exitCode = forbiddenLicenses.length === 0 ? 0 : 1;
