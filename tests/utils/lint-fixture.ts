import { assertIsObject } from "#/utils/assert.ts";
import { createFixtureProject } from "#/utils/fixture-project.ts";
import assert from "node:assert/strict";
import { join } from "node:path";

export function lintFixture(
  packageDirectory: string,
  configurationFiles: readonly string[],
  filesToWrite: Readonly<Record<string, string>>,
): ReadonlyMap<string, readonly unknown[]> {
  using project = createFixtureProject({
    filesCopiedFromRepository: configurationFiles.map((file) =>
      join(packageDirectory, file),
    ),
    linkedNodeModules: [packageDirectory],
    filesToWrite,
    workingDirectory: packageDirectory,
  });

  const result = project.run("eslint", [
    "--format",
    "json",
    ...Object.keys(filesToWrite),
  ]);
  assert.match(result.stdout, /^\[/u, result.stderr);
  const reports: unknown = JSON.parse(result.stdout);
  assert.ok(Array.isArray(reports), result.stderr);

  return new Map(
    reports.map((report: unknown) => {
      assertIsObject(report, "ESLint must report an object per file");
      assert.ok(Array.isArray(report["messages"]));
      const file = String(report["filePath"]).slice(
        project.directory.length + 1,
      );
      const rules = report["messages"].map((message: unknown) => {
        assertIsObject(message, "ESLint must report message objects");
        return message["ruleId"];
      });
      return [file, rules];
    }),
  );
}
