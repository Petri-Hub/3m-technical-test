import { HardHat, Headset } from "lucide-react"
import { useState } from "react"
import { useDemoSignIn } from "@/api/endpoints/auth/auth"
import { Role } from "@/api/model"
import { Button } from "@/shared/ui/button"
import { useCompleteAuthentication } from "../hooks/useCompleteAuthentication"
import { isDemoModeEnabled } from "../model/demoMode"
import { AuthErrorAlert } from "./AuthErrorAlert"

interface DemoSignInProps {
  readonly redirectTarget: string | undefined
}

export function DemoSignIn({ redirectTarget }: DemoSignInProps) {
  const [pendingRole, setPendingRole] = useState<Role | null>(null)
  const completeAuthentication = useCompleteAuthentication(redirectTarget)
  const demoSignInMutation = useDemoSignIn({
    mutation: {
      onSuccess: async (user) => {
        await completeAuthentication(user)
      },
      onSettled: () => {
        setPendingRole(null)
      },
    },
  })

  if (!isDemoModeEnabled()) {
    return null
  }

  function handleDemoSignIn(role: Role) {
    setPendingRole(role)
    demoSignInMutation.reset()
    demoSignInMutation.mutate({ data: { role } })
  }

  return (
    <section
      aria-label="Demo sign-in"
      className="mt-8 border-t border-border pt-6"
    >
      <p className="font-mono text-xs tracking-wider text-muted-foreground uppercase">
        Demo mode
      </p>

      <div className="mt-3 grid gap-2.5">
        <Button
          type="button"
          variant="outline"
          className="min-h-11 w-full justify-between px-3 sm:min-h-9"
          disabled={demoSignInMutation.isPending}
          onClick={() => {
            handleDemoSignIn(Role.EMPLOYEE)
          }}
        >
          <span className="flex items-center gap-2.5">
            <HardHat className="size-4 shrink-0" aria-hidden="true" />
            {pendingRole === Role.EMPLOYEE
              ? "Signing in..."
              : "Continue as employee"}
          </span>
          <span aria-hidden="true">→</span>
        </Button>

        <Button
          type="button"
          variant="outline"
          className="min-h-11 w-full justify-between px-3 sm:min-h-9"
          disabled={demoSignInMutation.isPending}
          onClick={() => {
            handleDemoSignIn(Role.SUPPORT)
          }}
        >
          <span className="flex items-center gap-2.5">
            <Headset className="size-4 shrink-0" aria-hidden="true" />
            {pendingRole === Role.SUPPORT
              ? "Signing in..."
              : "Continue as support agent"}
          </span>
          <span aria-hidden="true">→</span>
        </Button>
      </div>

      <AuthErrorAlert error={demoSignInMutation.error} />
    </section>
  )
}
