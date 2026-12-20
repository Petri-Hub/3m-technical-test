import { useGetCurrentUser } from "@/api/endpoints/auth/auth"
import type { ProblemDetails, UserProfile } from "@/api/model"
import { isApiError, type ApiError } from "@/shared/lib/api"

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

  const user = query.data ?? null

  return {
    user,
    isPending: false,
    isAuthenticated: user !== null,
    error: query.error,
  }
}

function isUnauthenticatedError(error: unknown): boolean {
  return isApiError(error) && error.status === 401
}
