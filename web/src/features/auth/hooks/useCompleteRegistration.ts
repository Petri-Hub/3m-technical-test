import { useQueryClient } from "@tanstack/react-query"
import { useRouter } from "@tanstack/react-router"
import { getGetCurrentUserQueryKey } from "@/api/endpoints/auth/auth"
import type { UserProfile } from "@/api/model"
import { sanitizeRedirectTarget } from "../model/redirect"

export function useCompleteRegistration(redirectTarget: string | undefined) {
  const queryClient = useQueryClient()
  const router = useRouter()

  return async function completeRegistration(user: UserProfile) {
    queryClient.setQueryData(getGetCurrentUserQueryKey(), user)

    const safeRedirect = sanitizeRedirectTarget(redirectTarget)

    await router.navigate({
      to: "/welcome",
      search: safeRedirect ? { redirect: safeRedirect } : {},
      replace: true,
    })
  }
}
