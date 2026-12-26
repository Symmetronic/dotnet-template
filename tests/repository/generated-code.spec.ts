import { createFixtureProject } from "#/utils/fixture-project.ts";
import { readRepositoryJson } from "#/utils/repository-files.ts";
import assert from "node:assert/strict";
import { chmodSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { z } from "zod";

const EXECUTABLE = 0o755;

const CHECK_SCRIPT = "scripts/check-generated-code.sh";

const GENERATED_FILES = {
  "backend/openapi/openapi.json": "committed",
  "frontend/src/api/generated/health.ts": "committed",
} as const;

function checkGeneratedCode(generatorCommand: string): number | null {
  using fixture = createFixtureProject({
    filesCopiedFromRepository: [CHECK_SCRIPT],
    filesToWrite: {
      ...GENERATED_FILES,
      "node_modules/.bin/npm": `#!/bin/sh\n${generatorCommand}\n`,
    },
  });

  chmodSync(join(fixture.directory, "node_modules/.bin/npm"), EXECUTABLE);

  return fixture.run("sh", [CHECK_SCRIPT]).status;
}

describe("npm run generate:check", () => {
  it("passes when the committed code is current", () => {
    assert.equal(checkGeneratedCode("true"), 0);
  });

  it("fails when generating changes, adds or removes a file, so that backend and frontend cannot drift apart", () => {
    for (const file of Object.keys(GENERATED_FILES)) {
      assert.equal(checkGeneratedCode(`echo changed > ${file}`), 1);
      assert.equal(checkGeneratedCode(`echo added > ${file}.new`), 1);
      assert.equal(checkGeneratedCode(`rm ${file}`), 1);
    }
  });

  it("is part of npm run verify", () => {
    const { scripts } = readRepositoryJson(
      "package.json",
      z.object({ scripts: z.object({ verify: z.string() }) }),
    );

    assert.match(scripts.verify, /\bgenerate:check\b/u);
  });
});
