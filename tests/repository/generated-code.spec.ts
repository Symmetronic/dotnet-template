import { createFixtureProject } from "#/utils/fixture-project.ts";
import {
  listRepositoryFiles,
  readRepositoryJson,
} from "#/utils/repository-files.ts";
import assert from "node:assert/strict";
import { chmodSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { z } from "zod";

const EXECUTABLE = 0o755;

const CHECK_SCRIPT = "scripts/check-generated-code.sh";

const OPENAPI_DESCRIPTION = "backend/openapi/openapi.json";

function checkOpenApiDescription(generatorCommand: string): number | null {
  using fixture = createFixtureProject({
    filesCopiedFromRepository: [CHECK_SCRIPT],
    filesToWrite: {
      [OPENAPI_DESCRIPTION]: "committed",
      "node_modules/.bin/npm": `#!/bin/sh\n${generatorCommand}\n`,
    },
  });

  chmodSync(join(fixture.directory, "node_modules/.bin/npm"), EXECUTABLE);

  return fixture.run("sh", [CHECK_SCRIPT]).status;
}

describe("generated API client", () => {
  it("is not committed, because every command that needs it generates it", () => {
    assert.deepEqual(listRepositoryFiles("frontend/src/api/generated/**"), []);
  });
});

describe("npm run generate:check", () => {
  it("passes when the committed OpenAPI description is current", () => {
    assert.equal(checkOpenApiDescription("true"), 0);
  });

  it("fails when generating changes, adds or removes a file, so that backend and frontend cannot drift apart", () => {
    for (const command of [
      `echo changed > ${OPENAPI_DESCRIPTION}`,
      `echo added > ${OPENAPI_DESCRIPTION}.new`,
      `rm ${OPENAPI_DESCRIPTION}`,
    ]) {
      assert.equal(checkOpenApiDescription(command), 1);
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
