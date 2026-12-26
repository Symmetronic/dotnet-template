import eslintReact from "@eslint-react/eslint-plugin";
import js from "@eslint/js";
import tanstackQuery from "@tanstack/eslint-plugin-query";
import type { Rule } from "eslint";
import prettierConfig from "eslint-config-prettier/flat";
import { importX } from "eslint-plugin-import-x";
import jsxA11y from "eslint-plugin-jsx-a11y-x";
import reactHooks from "eslint-plugin-react-hooks";
import { reactRefresh } from "eslint-plugin-react-refresh";
import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";

type Config = Parameters<typeof defineConfig>[number];

const MAX_DEPTH = 3;

const SOURCE_FILES = "src/**/*.{ts,tsx}";

const RELATIVE_IMPORTS = {
  regex: String.raw`^\.\.?/`,
  message: 'Import with the "#/" alias, e.g. "#/src/module.ts".',
};

const NON_STRING_ENUM_MEMBERS = {
  selector: String.raw`TSEnumMember:not([initializer.type="Literal"][initializer.raw=/^["']/u])`,
  message:
    'Give every enum member a string value, e.g. Up = "up", so that values stay readable and enums have no reverse mapping.',
};

const noComments: Rule.RuleModule = {
  meta: {
    type: "suggestion",
    messages: {
      comment:
        "State it in code: a name, a function or a test. Put the reason behind a decision in the commit message.",
    },
    schema: [],
  },
  create(context) {
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          if (comment.loc) {
            context.report({ loc: comment.loc, messageId: "comment" });
          }
        }
      },
    };
  },
};

const recommendedConfigs: Config[] = [
  globalIgnores(
    ["node_modules/", "dist/", "src/api/generated/"],
    "global-ignores",
  ),
  {
    name: "eslint-configuration",
    languageOptions: {
      parserOptions: {
        projectService: true,
      },
    },
    linterOptions: {
      noInlineConfig: true,
    },
  },
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  {
    name: "safe-types",
    rules: {
      "@typescript-eslint/ban-ts-comment": [
        "error",
        {
          "ts-check": true,
          "ts-expect-error": true,
          "ts-ignore": true,
          "ts-nocheck": true,
        },
      ],
      "@typescript-eslint/consistent-type-assertions": [
        "error",
        { assertionStyle: "never" },
      ],
      "@typescript-eslint/switch-exhaustiveness-check": "error",
      eqeqeq: "error",
    },
  },
  importX.flatConfigs.errors,
  importX.flatConfigs.typescript,
  {
    name: "correct-imports",
    rules: {
      "import-x/no-cycle": "error",
      "import-x/no-self-import": "error",
    },
  },
  {
    name: "absolute-imports",
    files: [SOURCE_FILES],
    rules: {
      "no-restricted-imports": ["error", { patterns: [RELATIVE_IMPORTS] }],
    },
  },
];

const reactConfigs: Config[] = [
  {
    name: "react",
    files: [SOURCE_FILES],
    extends: [
      eslintReact.configs["strict-type-checked"],
      reactHooks.configs.flat["recommended-latest"],
      reactRefresh.configs.vite(),
      jsxA11y.configs.strict,
      tanstackQuery.configs["flat/recommended-strict"],
    ],
  },
];

const stylisticConfigs: Config[] = [
  {
    name: "code-over-comments",
    plugins: {
      "code-over-comments": { rules: { "no-comments": noComments } },
    },
    rules: {
      "code-over-comments/no-comments": "error",
    },
  },
  tseslint.configs.stylisticTypeChecked,
  {
    name: "clean-imports",
    rules: {
      "import-x/no-duplicates": "error",
      "import-x/no-useless-path-segments": "error",
    },
  },
  {
    name: "string-enums",
    rules: {
      "no-restricted-syntax": ["error", NON_STRING_ENUM_MEMBERS],
    },
  },
  {
    name: "limit-mutations",
    rules: {
      "@typescript-eslint/prefer-readonly": "error",
      "no-param-reassign": ["error", { props: true }],
      "no-var": "error",
      "prefer-const": "error",
    },
  },
  {
    name: "no-debug-output",
    rules: {
      "no-alert": "error",
      "no-console": "error",
      "no-debugger": "error",
    },
  },
  {
    name: "no-magic-numbers",
    rules: {
      "@typescript-eslint/no-magic-numbers": [
        "error",
        {
          ignore: [-1, 0, 1],
          ignoreEnums: true,
          ignoreReadonlyClassProperties: true,
        },
      ],
    },
  },
  {
    name: "readability",
    rules: {
      "max-depth": ["error", MAX_DEPTH],
      "no-else-return": "error",
      "no-nested-ternary": "error",
    },
  },
];

export default defineConfig(
  ...recommendedConfigs,
  ...reactConfigs,
  ...stylisticConfigs,
  prettierConfig,
);
