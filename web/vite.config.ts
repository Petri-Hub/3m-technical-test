import path from "node:path"
import babel from "@rolldown/plugin-babel"
import tailwindcss from "@tailwindcss/vite"
import react, { reactCompilerPreset } from "@vitejs/plugin-react"
import { loadEnv, type ConfigEnv } from "vite"
import { defineConfig } from "vitest/config"
import { contentSecurityPolicy } from "./plugins/content-security-policy"

export default defineConfig(({ command, mode }) => ({
  plugins: [
    react(),
    babel({ presets: [reactCompilerPreset()] }),
    tailwindcss(),
    contentSecurityPolicy({
      apiUrl: getApiUrl(mode),
      isDevServer: isDevServer(command),
    }),
  ],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
  },
}))

function getApiUrl(mode: string): string {
  return loadEnv(mode, process.cwd(), "VITE_").VITE_API_URL ?? ""
}

function isDevServer(command: ConfigEnv["command"]): boolean {
  return command === "serve"
}
