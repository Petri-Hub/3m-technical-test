import { useLocation } from "@tanstack/react-router"
import { GuestOnlyLayout } from "./GuestOnlyLayout"
import { RequireSessionLayout } from "./RequireSessionLayout"

const PUBLIC_AUTH_PATHS = new Set(["/sign-in", "/register"])

export function RootLayout() {
  const location = useLocation()

  if (PUBLIC_AUTH_PATHS.has(location.pathname)) {
    return <GuestOnlyLayout />
  }

  return <RequireSessionLayout />
}
