import { defineConfig } from "orval"

export default defineConfig({
  helpdesk: {
    input: {
      target: "../contract/openapi.json",
    },
    output: {
      mode: "tags-split",
      target: "src/api/endpoints",
      schemas: "src/api/model",
      client: "react-query",
      httpClient: "fetch",
      clean: true,
      mock: {
        generators: [{ type: "msw" }],
      },
      override: {
        mutator: {
          path: "src/shared/lib/api.ts",
          name: "apiFetch",
        },
        fetch: {
          includeHttpResponseReturnType: false,
        },
      },
    },
  },
  helpdeskZod: {
    input: {
      target: "../contract/openapi.json",
    },
    output: {
      mode: "tags-split",
      target: "src/api/zod",
      client: "zod",
      clean: true,
    },
  },
})
