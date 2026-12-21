import { useLocation } from "@tanstack/react-router"
import { useClickSound } from "@/shared/hooks/useClickSound"
import { GuestOnlyLayout } from "./GuestOnlyLayout"
import { RequireSessionLayout } from "./RequireSessionLayout"

const PUBLIC_AUTH_PATHS = new Set(["/sign-in", "/register"])

export function RootLayout() {
  useClickSound()

  const location = useLocation()

  if (PUBLIC_AUTH_PATHS.has(location.pathname)) {
    return <GuestOnlyLayout />
  }

  return <RequireSessionLayout />
}
