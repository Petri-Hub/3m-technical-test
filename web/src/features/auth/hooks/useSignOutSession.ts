import { useQueryClient } from "@tanstack/react-query"
import { useRouter } from "@tanstack/react-router"
import { toast } from "sonner"
import { useSignOut } from "@/api/endpoints/auth/auth"
import { describeProblem } from "@/shared/lib/problem"

export function useSignOutSession() {
  const queryClient = useQueryClient()
  const router = useRouter()

  const signOutMutation = useSignOut({
    mutation: {
      onSuccess: async () => {
        await cancelActiveQueries()
        clearQueryCache()

        await redirectToSignIn()
      },
      onError: (error) => {
        toast.error(describeProblem(error))
      },
    },
  })

  async function cancelActiveQueries() {
    await queryClient.cancelQueries()
  }

  function clearQueryCache() {
    queryClient.clear()
  }

  async function redirectToSignIn() {
    await router.navigate({ to: "/sign-in", replace: true })
  }

  return signOutMutation
}
