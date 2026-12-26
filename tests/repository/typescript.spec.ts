import { createFixtureProject } from "#/utils/fixture-project.ts";
import assert from "node:assert/strict";
import { describe, it } from "node:test";

interface Violation {
  readonly description: string;
  readonly error: string;
  readonly source: string;
}

const VIOLATIONS: readonly Violation[] = [
  {
    description:
      "type imports without the type modifier, so that Node.js does not import types at runtime",
    error: "TS1484",
    source: `import { Shape } from "./shape.ts";
      export const shapes: Shape[] = [];`,
  },
  {
    description: "implicit any",
    error: "TS7006",
    source: `export function double(value) { return value; }`,
  },
  {
    description: "unchecked null",
    error: "TS18047",
    source: `export function size(text: string | null): number { return text.length; }`,
  },
  {
    description: "unchecked indexed access",
    error: "TS2322",
    source: `export function first(items: readonly string[]): string { return items[0]; }`,
  },
  {
    description: "undefined for optional properties",
    error: "TS2375",
    source: `interface Options { readonly name?: string }
      export const options: Options = { name: undefined };`,
  },
  {
    description: "missing returns",
    error: "TS7030",
    source: `export function sign(value: number): string | undefined {
        if (value) { return "non-zero"; }
      }`,
  },
  {
    description: "unused locals",
    error: "TS6133",
    source: `const unused = "";
      export {};`,
  },
  {
    description: "property access on index signatures",
    error: "TS4111",
    source: `export function port(env: Readonly<Record<string, string>>): string | undefined {
        return env.PORT;
      }`,
  },
  {
    description: "overrides without the override modifier",
    error: "TS4114",
    source: `class Base { greet(): string { return ""; } }
      export class Child extends Base { greet(): string { return "child"; } }`,
  },
  {
    description: "unchecked caught errors",
    error: "TS18046",
    source: `export function message(action: () => void): string {
        try { action(); return ""; } catch (error) { return error.message; }
      }`,
  },
];

const ERASABLE_SYNTAX = `
  import { type Shape } from "./shape.ts";
  export const DIRECTION = { Up: "Up", Down: "Down" } as const;
  export type Direction = keyof typeof DIRECTION;
  export class Figure {
    readonly shape: Shape;
    constructor(shape: Shape) { this.shape = shape; }
  }
`;

const ENUM_SYNTAX = `export enum Direction { Up = "up", Down = "down" }`;

const TYPE_CHECKS = [
  {
    packageDirectory: "frontend",
    configurationFiles: [
      "tsconfig.app.json",
      "tsconfig.base.json",
      "tsconfig.json",
      "tsconfig.node.json",
    ],
    args: ["--build", "--pretty", "false"],
  },
  {
    packageDirectory: "tests",
    configurationFiles: ["tsconfig.json"],
    args: ["--pretty", "false"],
  },
] as const;

function violationFile(index: number): string {
  return `src/violation-${String(index)}.ts`;
}

function typeCheckFixture({
  packageDirectory,
  configurationFiles,
  args,
}: (typeof TYPE_CHECKS)[number]): string {
  using project = createFixtureProject({
    filesCopiedFromRepository: [
      `${packageDirectory}/package.json`,
      ...configurationFiles.map((file) => `${packageDirectory}/${file}`),
    ],
    linkedNodeModules: [packageDirectory],
    workingDirectory: packageDirectory,
    filesToWrite: {
      "fixture.config.ts": "export {};",
      "src/shape.ts": "export interface Shape { readonly area: number }",
      "src/erasable.ts": ERASABLE_SYNTAX,
      "src/enum.ts": ENUM_SYNTAX,
      ...Object.fromEntries(
        VIOLATIONS.map(({ source }, index) => [violationFile(index), source]),
      ),
    },
  });

  return project.run("tsc", args).stdout;
}

for (const typeCheck of TYPE_CHECKS) {
  describe(`TypeScript configuration of ${typeCheck.packageDirectory}`, () => {
    const output = typeCheckFixture(typeCheck);

    it("accepts syntax that Node.js can strip", () => {
      assert.doesNotMatch(output, /^src\/erasable\.ts/mu, output);
    });

    it("accepts enums", () => {
      assert.doesNotMatch(output, /^src\/enum\.ts/mu, output);
    });

    for (const [index, { description, error }] of VIOLATIONS.entries()) {
      it(`rejects ${description}`, () => {
        assert.match(
          output,
          new RegExp(
            `^${violationFile(index)}\\(\\d+,\\d+\\): error ${error}:`,
            "mu",
          ),
          output,
        );
      });
    }
  });
}
