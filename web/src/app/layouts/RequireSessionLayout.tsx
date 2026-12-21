import { Navigate, Outlet, useLocation } from "@tanstack/react-router"
import { useSession } from "@/features/auth/hooks/useSession"
import { AppLayout } from "../layout"
import { SessionCheckFallback } from "./SessionCheckFallback"

const STANDALONE_SIGNED_IN_PATHS = new Set(["/welcome"])

export function RequireSessionLayout() {
  const location = useLocation()
  const session = useSession()

  if (session.isPending) {
    return <SessionCheckFallback />
  }

  if (!session.isAuthenticated) {
    return (
      <Navigate to="/sign-in" search={{ redirect: location.href }} replace />
    )
  }

  if (STANDALONE_SIGNED_IN_PATHS.has(location.pathname)) {
    return <Outlet />
  }

  return <AppLayout />
}
