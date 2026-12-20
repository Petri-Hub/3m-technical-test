import path from "node:path"
import babel from "@rolldown/plugin-babel"
import tailwindcss from "@tailwindcss/vite"
import react, { reactCompilerPreset } from "@vitejs/plugin-react"
import { defineConfig, loadEnv, type Plugin } from "vite"

function extractOrigin(rawUrl: string): string | null {
  if (!rawUrl.trim()) {
    return null
  }

  try {
    return new URL(rawUrl).origin
  } catch {
    return null
  }
}

function buildContentSecurityPolicy(
  apiOrigin: string | null,
  isDevServer: boolean,
): string {
  const connectSources = ["'self'"]

  if (apiOrigin !== null) {
    connectSources.push(apiOrigin)
  }

  if (isDevServer) {
    connectSources.push("ws:", "wss:")
  }

  const scriptSources = isDevServer ? "'self' 'unsafe-inline'" : "'self'"

  return [
    "default-src 'self'",
    `script-src ${scriptSources}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    `connect-src ${connectSources.join(" ")}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ")
}

function contentSecurityPolicyPlugin(
  apiOrigin: string | null,
  isDevServer: boolean,
): Plugin {
  const policy = buildContentSecurityPolicy(apiOrigin, isDevServer)

  return {
    name: "helpdesk-csp",
    transformIndexHtml(html) {
      return html.replace("%CSP%", policy)
    },
  }
}

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_")
  const apiOrigin = extractOrigin(env.VITE_API_URL ?? "")
  const isDevServer = command === "serve"

  return {
    plugins: [
      react(),
      babel({ presets: [reactCompilerPreset()] }),
      tailwindcss(),
      contentSecurityPolicyPlugin(apiOrigin, isDevServer),
    ],
    resolve: {
      alias: {
        "@": path.resolve(import.meta.dirname, "./src"),
      },
    },
  }
})
