import { Navigate } from "@tanstack/react-router"
import { Role, type UserProfile } from "@/api/model"
import { useSession } from "@/features/auth/hooks/useSession"
import { EmployeeHomePage } from "@/features/tickets/pages/EmployeeHomePage"
import { SessionCheckFallback } from "./SessionCheckFallback"

export function HomeByRole() {
  const session = useSession()

  if (session.isPending) {
    return <SessionCheckFallback />
  }

  if (isSupportAgent(session.user)) {
    return <Navigate to="/tickets" replace />
  }

  return <EmployeeHomePage />
}

function isSupportAgent(user: UserProfile | null): boolean {
  return user?.role === Role.SUPPORT
}
