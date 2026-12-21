import { z } from "zod"

export type AuthRedirectSearch = z.infer<typeof authRedirectSearch>

const DEFAULT_REDIRECT = "/tickets"
const AUTH_PATHS = new Set(["/sign-in", "/register", "/welcome"])

export const authRedirectSearch = z.object({
  redirect: z.string().optional().catch(undefined),
})

export function sanitizeRedirectTarget(
  target: string | undefined,
): string | undefined {
  if (target === undefined || !isRelativeAppPath(target)) {
    return undefined
  }

  if (AUTH_PATHS.has(pathnameOf(target))) {
    return undefined
  }

  return target
}

export function resolveSafeRedirect(
  target: string | undefined,
  fallback: string = DEFAULT_REDIRECT,
): string {
  return sanitizeRedirectTarget(target) ?? fallback
}

function isRelativeAppPath(target: string): boolean {
  return (
    target.startsWith("/") &&
    !target.startsWith("//") &&
    !target.startsWith("/\\")
  )
}

function pathnameOf(target: string): string {
  const withoutHash = target.split("#", 1)[0] ?? target

  return withoutHash.split("?", 1)[0] ?? withoutHash
}
