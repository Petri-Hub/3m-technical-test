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
      baseUrl: {
        runtime: "apiUrl",
        imports: [{ name: "apiUrl", importPath: "@/shared/lib/api" }],
      },
      mock: {
        generators: [{ type: "msw" }],
      },
      override: {
        fetch: {
          includeHttpResponseReturnType: false,
        },
        requestOptions: {
          credentials: "include",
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
