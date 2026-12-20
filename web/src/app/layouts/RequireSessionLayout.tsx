import { Navigate, useLocation } from "@tanstack/react-router"
import { useSession } from "@/features/auth/hooks/useSession"
import { AppLayout } from "../layout"
import { SessionCheckFallback } from "./SessionCheckFallback"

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

  return <AppLayout />
}
