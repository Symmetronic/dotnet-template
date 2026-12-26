import { createFixtureProject } from "#/utils/fixture-project.ts";
import { lintFixture } from "#/utils/lint-fixture.ts";
import assert from "node:assert/strict";
import { describe, it } from "node:test";

interface Violation {
  readonly description: string;
  readonly rule: string;
  readonly source: string;
}

const FRONTEND_VIOLATIONS: readonly Violation[] = [
  {
    description: "comments",
    rule: "code-over-comments/no-comments",
    source: `/** The value. */
      export const value = 1;`,
  },
  {
    description: "debug output",
    rule: "no-console",
    source: `console.log("debug output");`,
  },
  {
    description: "inline comments that disable rules",
    rule: "no-console",
    source: `// eslint-disable-next-line no-console
      console.log("debug output");`,
  },
  {
    description: "relative imports",
    rule: "no-restricted-imports",
    source: `export { value } from "./value.ts";`,
  },
  {
    description: "type assertions",
    rule: "@typescript-eslint/consistent-type-assertions",
    source: `export const text = String(1) as "1";`,
  },
  {
    description: "the any type",
    rule: "@typescript-eslint/no-explicit-any",
    source: `export function describe(input: any): string { return String(input); }`,
  },
  {
    description: "floating promises",
    rule: "@typescript-eslint/no-floating-promises",
    source: `Promise.reject(new Error("unhandled"));`,
  },
  {
    description: "magic numbers",
    rule: "@typescript-eslint/no-magic-numbers",
    source: `export function toCents(euros: number): number { return euros * 100; }`,
  },
  {
    description: "loose equality",
    rule: "eqeqeq",
    source: `export function isEmpty(text: string): boolean { return text == ""; }`,
  },
  {
    description: "enum members without a value",
    rule: "no-restricted-syntax",
    source: `export enum Direction { Up, Down }`,
  },
  {
    description: "enum members with a numeric value",
    rule: "no-restricted-syntax",
    source: `export enum Level { Low = 1 }`,
  },
  {
    description: "comments that disable the type checker",
    rule: "@typescript-eslint/ban-ts-comment",
    source: `// @ts-expect-error
      export const count: number = "1";`,
  },
  {
    description: "deeply nested code",
    rule: "max-depth",
    source: `export function run(on: boolean): void {
        if (on) { if (on) { if (on) { if (on) { run(on); } } } }
      }`,
  },
  {
    description: "nested ternaries",
    rule: "no-nested-ternary",
    source: `export function sign(value: number): number { return value > 0 ? 1 : value < 0 ? -1 : 0; }`,
  },
  {
    description: "conditional React hooks",
    rule: "react-hooks/rules-of-hooks",
    source: `import { useState } from "react";
      export function useValue(on: boolean): number {
        if (on) { const [value] = useState(0); return value; }
        return 0;
      }`,
  },
  {
    description: "missing dependencies of React hooks",
    rule: "react-hooks/exhaustive-deps",
    source: `import { useEffect } from "react";
      export function useTitle(title: string): void {
        useEffect(() => { document.title = title; }, []);
      }`,
  },
  {
    description: "list items without a key",
    rule: "@eslint-react/no-missing-key",
    source: `import type { ReactElement } from "react";
      export function List({ items }: { readonly items: readonly string[] }): ReactElement {
        return <ul>{items.map((item) => <li>{item}</li>)}</ul>;
      }`,
  },
  {
    description: "images without alternative text",
    rule: "jsx-a11y-x/alt-text",
    source: `import type { ReactElement } from "react";
      export function Logo(): ReactElement { return <img src="/logo.svg" />; }`,
  },
  {
    description: "query functions that use values missing in the query key",
    rule: "@tanstack/query/exhaustive-deps",
    source: `import { useQuery } from "@tanstack/react-query";
      export function useItem(id: string): unknown {
        return useQuery({ queryKey: ["item"], queryFn: () => fetch(id) }).data;
      }`,
  },
];

const VIOLATIONS_FORBIDDEN_IN_TESTS: readonly Violation[] = [
  {
    description: "comments that disable the type checker",
    rule: "@typescript-eslint/ban-ts-comment",
    source: `// @ts-expect-error
      export const count: number = "1";`,
  },
  {
    description: "inline comments that disable rules",
    rule: "no-console",
    source: `// eslint-disable-next-line no-console
      console.log("debug output");`,
  },
  {
    description: "floating promises",
    rule: "@typescript-eslint/no-floating-promises",
    source: `Promise.reject(new Error("unhandled"));`,
  },
];

const CLEAN_SOURCE = `import { value } from "#/src/value.ts";

export const copy = value;

export enum Direction {
  Up = "up",
  Down = "down",
}
`;

const MISSING_AWAIT = `import { expect, test } from "@playwright/test";

test("page has a heading", async ({ page }) => {
  await page.goto("/");
  expect(page.getByRole("heading")).toBeVisible();
});
`;

const FRONTEND_CONFIGURATION = [
  "eslint.config.ts",
  "package.json",
  "tsconfig.app.json",
  "tsconfig.base.json",
  "tsconfig.json",
  "tsconfig.node.json",
] as const;

const TESTS_CONFIGURATION = [
  "eslint.config.ts",
  "package.json",
  "tsconfig.json",
] as const;

function violationFile(index: number): string {
  return `src/violation-${String(index)}.tsx`;
}

function violationFiles(
  violations: readonly Violation[],
): Readonly<Record<string, string>> {
  return Object.fromEntries(
    violations.map(({ source }, index) => [violationFile(index), source]),
  );
}

describe("linting", () => {
  describe("frontend/eslint.config.ts", () => {
    const rulesByFile = lintFixture("frontend", FRONTEND_CONFIGURATION, {
      "src/value.ts": "export const value = 1;\n",
      "src/clean.ts": CLEAN_SOURCE,
      "src/api/generated/client.ts": "// Generated\nexport const count = 42;\n",
      ...violationFiles(FRONTEND_VIOLATIONS),
    });

    it("accepts clean code", () => {
      assert.deepEqual(rulesByFile.get("src/clean.ts"), []);
    });

    it("ignores generated code", () => {
      assert.deepEqual(rulesByFile.get("src/api/generated/client.ts"), [null]);
    });

    for (const [
      index,
      { description, rule },
    ] of FRONTEND_VIOLATIONS.entries()) {
      it(`rejects ${description}`, () => {
        const rules = rulesByFile.get(violationFile(index));

        assert.ok(rules?.includes(rule), JSON.stringify(rules));
      });
    }
  });

  describe("tests/eslint.config.ts", () => {
    const rulesByFile = lintFixture("tests", TESTS_CONFIGURATION, {
      "e2e/missing-await.spec.ts": MISSING_AWAIT,
      ...violationFiles(VIOLATIONS_FORBIDDEN_IN_TESTS),
    });

    for (const [
      index,
      { description, rule },
    ] of VIOLATIONS_FORBIDDEN_IN_TESTS.entries()) {
      it(`rejects ${description}`, () => {
        const rules = rulesByFile.get(violationFile(index));

        assert.ok(rules?.includes(rule), JSON.stringify(rules));
      });
    }

    it("rejects Playwright assertions without await, so that tests cannot pass by accident", () => {
      const rules = rulesByFile.get("e2e/missing-await.spec.ts");

      assert.ok(
        rules?.includes("@typescript-eslint/no-floating-promises"),
        JSON.stringify(rules),
      );
    });
  });

  for (const packageDirectory of ["frontend", "tests"]) {
    it(`knip rejects unused files and dependencies in ${packageDirectory}`, () => {
      using project = createFixtureProject({
        linkedNodeModules: [packageDirectory],
        workingDirectory: packageDirectory,
        filesToWrite: {
          "package.json": JSON.stringify({
            name: "fixture",
            type: "module",
            private: true,
            dependencies: { "unused-dependency": "1.0.0" },
          }),
          "src/index.ts": "export const value = 1;\n",
          "src/unused.ts": "export const unused = 1;\n",
        },
      });

      const result = project.run("knip", []);

      assert.notEqual(result.status, 0);
      assert.match(result.stdout, /src\/unused\.ts/u);
      assert.match(result.stdout, /unused-dependency/u);
    });
  }
});
