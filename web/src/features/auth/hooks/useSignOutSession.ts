import { useQueryClient } from "@tanstack/react-query"
import { useRouter } from "@tanstack/react-router"
import { toast } from "sonner"
import { useSignOut } from "@/api/endpoints/auth/auth"
import { describeProblem } from "@/shared/lib/problem"

export function useSignOutSession() {
  const queryClient = useQueryClient()
  const router = useRouter()

  return useSignOut({
    mutation: {
      onSuccess: async () => {
        await queryClient.cancelQueries()
        queryClient.clear()
        await router.navigate({ to: "/sign-in", replace: true })
      },
      onError: (error) => {
        toast.error(describeProblem(error))
      },
    },
  })
}
