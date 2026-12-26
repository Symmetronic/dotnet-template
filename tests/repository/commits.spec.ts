import { createFixtureProject } from "#/utils/fixture-project.ts";
import { REPOSITORY_DIRECTORY } from "#/utils/repository-directory.ts";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { describe, it } from "node:test";

interface UnformattedFile {
  readonly description: string;
  readonly file: string;
  readonly unformatted: string;
  readonly formatted: string;
}

const UNSORTED_IMPORTS = `import { b } from "./b.ts";
import { a } from "./a.ts";
export const pair = {a,b}
`;

const SORTED_IMPORTS = `import { a } from "./a.ts";
import { b } from "./b.ts";
export const pair = { a, b };
`;

const UNFORMATTED_FILES: readonly UnformattedFile[] = [
  {
    description: "shared files",
    file: "fixture.json",
    unformatted: `{"value":1}`,
    formatted: `{ "value": 1 }\n`,
  },
  {
    description: "C# files",
    file: "backend/src/Fixture.cs",
    unformatted: "class Fixture{int value;}",
    formatted: "class Fixture\n{\n    int value;\n}\n",
  },
  {
    description: "frontend files and organizes their imports",
    file: "frontend/src/fixture.ts",
    unformatted: UNSORTED_IMPORTS,
    formatted: SORTED_IMPORTS,
  },
  {
    description: "test files and organizes their imports",
    file: "tests/fixture.ts",
    unformatted: UNSORTED_IMPORTS,
    formatted: SORTED_IMPORTS,
  },
];

function runCommitMessageHook(message: string): number | null {
  using project = createFixtureProject({
    filesToWrite: { COMMIT_EDITMSG: message },
  });

  return spawnSync(
    "git",
    [
      "hook",
      "run",
      "commit-msg",
      "--",
      join(project.directory, "COMMIT_EDITMSG"),
    ],
    { cwd: REPOSITORY_DIRECTORY, encoding: "utf8" },
  ).status;
}

describe("commits", () => {
  it("commit-msg hook accepts Conventional Commits with a capitalized summary", () => {
    assert.equal(runCommitMessageHook("feat: Add login"), 0);
  });

  it("commit-msg hook rejects messages without a Conventional Commits type", () => {
    assert.notEqual(runCommitMessageHook("Add login"), 0);
  });

  it("commit-msg hook rejects summaries that are not capitalized", () => {
    assert.notEqual(runCommitMessageHook("feat: add login"), 0);
  });

  describe("lint-staged", () => {
    using project = createFixtureProject({
      filesCopiedFromRepository: [
        ".lintstagedrc.json",
        ".prettierignore",
        ".prettierrc.json",
        "package.json",
        "backend/.config",
        "backend/.editorconfig",
        "backend/global.json",
        "backend/nuget.config",
        "frontend/.lintstagedrc.json",
        "frontend/package.json",
        "frontend/prettier.config.ts",
        "frontend/src/index.css",
        "tests/.lintstagedrc.json",
        "tests/package.json",
        "tests/prettier.config.ts",
      ],
      linkedNodeModules: [".", "frontend", "tests"],
      filesToWrite: Object.fromEntries(
        UNFORMATTED_FILES.map(({ file, unformatted }) => [file, unformatted]),
      ),
    });
    project.run("git", ["init", "--quiet"]);
    project.run("git", ["add", ...UNFORMATTED_FILES.map(({ file }) => file)]);
    const { status, stderr } = project.run("lint-staged", []);
    const stagedFiles = new Map(
      UNFORMATTED_FILES.map(({ file }) => [
        file,
        project.run("git", ["show", `:${file}`]).stdout,
      ]),
    );

    for (const { description, file, formatted } of UNFORMATTED_FILES) {
      it(`formats staged ${description}`, () => {
        assert.equal(status, 0, stderr);
        assert.equal(stagedFiles.get(file), formatted);
      });
    }
  });
});
