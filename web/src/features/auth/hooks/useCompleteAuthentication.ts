import { useQueryClient } from "@tanstack/react-query"
import { useRouter } from "@tanstack/react-router"
import { getGetCurrentUserQueryKey } from "@/api/endpoints/auth/auth"
import type { UserProfile } from "@/api/model"
import { resolveSafeRedirect } from "../model/redirect"

export function useCompleteAuthentication(redirectTarget: string | undefined) {
  const queryClient = useQueryClient()
  const router = useRouter()

  return async function completeAuthentication(user: UserProfile) {
    queryClient.setQueryData(getGetCurrentUserQueryKey(), user)

    await router.navigate({
      href: resolveSafeRedirect(redirectTarget),
      replace: true,
    })
  }
}
