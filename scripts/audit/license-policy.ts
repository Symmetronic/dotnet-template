import { readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";

const POLICY_FILE = "allowed-licenses.json";

const TOKEN = /[()]|[^\s()]+/gu;

const policySchema = z.strictObject({
  licenses: z.array(z.string()),
  packageExceptions: z.record(z.string(), z.string()),
  licenseUrls: z.record(z.string(), z.string()),
});

export type LicensePolicy = z.output<typeof policySchema>;

export function readLicensePolicy(repositoryDirectory: string): LicensePolicy {
  return policySchema.parse(
    JSON.parse(readFileSync(join(repositoryDirectory, POLICY_FILE), "utf8")),
  );
}

export function isLicenseAllowed(
  expression: string,
  allowedLicenses: ReadonlySet<string>,
): boolean {
  const tokens = expression.match(TOKEN) ?? [];
  let position = 0;
  const syntaxErrors: string[] = [];

  function takeIf(token: string): boolean {
    if (tokens[position] !== token) {
      return false;
    }
    position += 1;
    return true;
  }

  function parseTerm(): boolean {
    if (takeIf("(")) {
      const isAllowed = parseAlternatives();
      if (!takeIf(")")) {
        syntaxErrors.push("Closing parenthesis is missing.");
      }
      return isAllowed;
    }
    const license = tokens[position];
    position += 1;
    return license !== undefined && allowedLicenses.has(license);
  }

  function parseCombination(): boolean {
    let isAllowed = parseTerm();
    while (takeIf("AND")) {
      const isNextAllowed = parseTerm();
      isAllowed &&= isNextAllowed;
    }
    return isAllowed;
  }

  function parseAlternatives(): boolean {
    let isAllowed = parseCombination();
    while (takeIf("OR")) {
      const isNextAllowed = parseCombination();
      isAllowed ||= isNextAllowed;
    }
    return isAllowed;
  }

  const isAllowed = parseAlternatives();

  return isAllowed && syntaxErrors.length === 0 && position === tokens.length;
}
