import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Kodestilen i AGENTS.md som lint kan sjekke.
  {
    files: ["**/*.ts", "**/*.tsx"],
    rules: {
      "@typescript-eslint/consistent-type-definitions": ["error", "type"],
      "react/function-component-definition": [
        "error",
        { namedComponents: "function-declaration", unnamedComponents: ["function-expression", "arrow-function"] },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Agentenes worktrees ligger her og skal ikke lintes fra hovedmappen.
    ".claude/**",
  ]),
]);

export default eslintConfig;
