import { Outlet, useLocation } from "@tanstack/react-router"
import { useSession } from "@/features/auth/hooks/useSession"
import { resolveSafeRedirect } from "@/features/auth/model/redirect"
import { RedirectToHref } from "./RedirectToHref"
import { SessionCheckFallback } from "./SessionCheckFallback"

export function GuestOnlyLayout() {
  const location = useLocation()
  const { isPending, isAuthenticated } = useSession()

  if (isPending) {
    return <SessionCheckFallback />
  }

  if (isAuthenticated) {
    const destination = resolveSafeRedirect(readRedirectParam(location.search))

    return <RedirectToHref href={destination} />
  }

  return <Outlet />
}

function readRedirectParam(search: unknown): string | undefined {
  if (
    typeof search !== "object" ||
    search === null ||
    !("redirect" in search)
  ) {
    return undefined
  }

  return typeof search.redirect === "string" ? search.redirect : undefined
}
