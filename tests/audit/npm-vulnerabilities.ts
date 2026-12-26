import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { z } from "zod";

const NPM_PACKAGE_DIRECTORIES = [".", "frontend", "tests"] as const;

const auditReport = z.object({
  vulnerabilities: z.record(
    z.string(),
    z.object({
      via: z.array(
        z.union([z.string(), z.object({ name: z.string(), url: z.url() })]),
      ),
    }),
  ),
});

function auditNpmPackage(
  repositoryDirectory: string,
  packageDirectory: string,
): readonly string[] {
  const { stdout, stderr } = spawnSync("npm", ["audit", "--json"], {
    cwd: join(repositoryDirectory, packageDirectory),
    encoding: "utf8",
  });
  const report = auditReport.safeParse(JSON.parse(stdout || "null"));

  if (!report.success) {
    throw new Error(
      `Unexpected npm audit output in ${packageDirectory}: ${stdout}${stderr}`,
    );
  }

  return Object.values(report.data.vulnerabilities)
    .flatMap(({ via }) => via)
    .filter((advisory) => typeof advisory === "object")
    .map(({ name, url }) => `npm ${packageDirectory}: ${name} ${url}`);
}

export function findNpmVulnerabilities(
  repositoryDirectory: string,
): readonly string[] {
  return NPM_PACKAGE_DIRECTORIES.flatMap((packageDirectory) =>
    auditNpmPackage(repositoryDirectory, packageDirectory),
  );
}
