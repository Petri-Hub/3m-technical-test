import type { Plugin } from "vite"

interface ContentSecurityPolicyOptions {
  apiUrl: string
  isDevServer: boolean
}

export function contentSecurityPolicy({
  apiUrl,
  isDevServer,
}: ContentSecurityPolicyOptions): Plugin {
  const policy = buildPolicy(originOf(apiUrl), isDevServer)

  return {
    name: "helpdesk-content-security-policy",
    transformIndexHtml: (html) => html.replace("%CSP%", policy),
  }
}

function buildPolicy(apiOrigin: string | null, isDevServer: boolean): string {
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

function originOf(url: string): string | null {
  if (!url.trim()) {
    return null
  }

  try {
    return new URL(url).origin
  } catch {
    return null
  }
}
