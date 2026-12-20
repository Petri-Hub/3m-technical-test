import { useGetCurrentUser } from "@/api/endpoints/auth/auth"
import { Role, type ProblemDetails, type UserProfile } from "@/api/model"
import { ApiError } from "@/shared/lib/api"

export interface Session {
  readonly user: UserProfile | null
  readonly isPending: boolean
  readonly isAuthenticated: boolean
  readonly error: ApiError<ProblemDetails> | null
}

export function useSession(): Session {
  const query = useGetCurrentUser({
    query: {
      retry: false,
    },
  })

  if (query.isPending) {
    return {
      user: null,
      isPending: true,
      isAuthenticated: false,
      error: null,
    }
  }

  if (isUnauthenticatedError(query.error)) {
    return {
      user: null,
      isPending: false,
      isAuthenticated: false,
      error: null,
    }
  }

  const user = isUserProfile(query.data) ? query.data : null

  return {
    user,
    isPending: false,
    isAuthenticated: user !== null,
    error: query.error,
  }
}

function isUnauthenticatedError(error: unknown): boolean {
  return error instanceof ApiError && error.status === 401
}

function isUserProfile(value: unknown): value is UserProfile {
  return (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    typeof value.id === "number" &&
    "name" in value &&
    typeof value.name === "string" &&
    "email" in value &&
    typeof value.email === "string" &&
    "role" in value &&
    (value.role === Role.EMPLOYEE || value.role === Role.SUPPORT)
  )
}
