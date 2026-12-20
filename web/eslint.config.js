import js from "@eslint/js"
import boundaries from "eslint-plugin-boundaries"
import react from "eslint-plugin-react"
import reactHooks from "eslint-plugin-react-hooks"
import globals from "globals"
import tseslint from "typescript-eslint"

export default tseslint.config(
  {
    ignores: ["dist/**", "src/api/**", "eslint.config.js"],
  },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  ...tseslint.configs.stylisticTypeChecked,
  reactHooks.configs.flat.recommended,
  {
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: 2023,
      globals: globals.browser,
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    plugins: {
      boundaries,
    },
    settings: {
      "import/resolver": {
        typescript: {
          alwaysTryTypes: true,
          project: "./tsconfig.json",
        },
      },
      "boundaries/include": ["src/**/*.{ts,tsx}"],
      "boundaries/elements": [
        {
          type: "app",
          pattern: ["src/app", "src/app/layouts"],
        },
        {
          type: "feature",
          pattern: "src/features/*/{pages,components,hooks,model}",
          capture: ["feature", "slice"],
        },
        {
          type: "shared",
          pattern: "src/shared/{ui,hooks,lib}",
        },
        {
          type: "api",
          pattern: "src/api",
        },
        {
          type: "test",
          pattern: "src/test",
        },
      ],
      "boundaries/files": [
        {
          pattern: ["src/main.tsx", "src/vite-env.d.ts"],
          category: "entry",
        },
        {
          pattern: "src/**/*.test.{ts,tsx}",
          category: "test",
        },
      ],
    },
    rules: {
      "boundaries/no-unknown-files": "error",
      "boundaries/no-unknown-dependencies": "error",
      "boundaries/dependencies": [
        "error",
        {
          default: "disallow",
          policies: [
            {
              from: { file: { categories: "entry" } },
              allow: {
                to: { element: { types: ["app", "shared"] } },
              },
            },
            {
              from: { element: { type: "app" } },
              allow: {
                to: {
                  element: { types: ["app", "feature", "shared", "api"] },
                },
              },
            },
            {
              from: { element: { type: "feature" } },
              allow: {
                to: {
                  element: { types: ["shared", "api"] },
                },
              },
            },
            {
              from: { element: { type: "feature" } },
              allow: {
                to: {
                  element: {
                    type: "feature",
                    captured: {
                      feature: "{{ from.element.captured.feature }}",
                    },
                  },
                },
              },
            },
            {
              from: { element: { type: "shared" } },
              allow: {
                to: { element: { type: "shared" } },
              },
            },
            {
              from: { element: { type: "test" } },
              allow: {
                to: {
                  element: {
                    types: ["app", "feature", "shared", "api", "test"],
                  },
                },
              },
            },
            {
              from: { file: { categories: "test" } },
              allow: {
                to: {
                  element: {
                    types: ["app", "feature", "shared", "api", "test"],
                  },
                },
              },
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/**/*.tsx"],
    ignores: ["src/api/**", "src/shared/ui/**"],
    plugins: {
      react,
    },
    settings: {
      react: {
        version: "19",
      },
    },
    rules: {
      "react/no-multi-comp": ["error", { ignoreStateless: false }],
    },
  },
)
