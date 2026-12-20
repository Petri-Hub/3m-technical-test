import { z } from "zod"

export const authRedirectSearch = z.object({
  redirect: z.string().optional().catch(undefined),
})

export type AuthRedirectSearch = z.infer<typeof authRedirectSearch>

const DEFAULT_REDIRECT = "/tickets"
const AUTH_PATHS = new Set(["/sign-in", "/register"])

export function resolveSafeRedirect(target: string | undefined): string {
  if (target === undefined || !isRelativeAppPath(target)) {
    return DEFAULT_REDIRECT
  }

  if (AUTH_PATHS.has(pathnameOf(target))) {
    return DEFAULT_REDIRECT
  }

  return target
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
