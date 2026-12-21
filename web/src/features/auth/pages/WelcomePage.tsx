import { getRouteApi, useRouter } from "@tanstack/react-router"
import { Button } from "@/shared/ui/button"
import { AuthShell } from "../components/AuthShell"
import { useCountdown } from "../hooks/useCountdown"
import { useSession } from "../hooks/useSession"
import { resolveSafeRedirect } from "../model/redirect"

const WELCOME_REDIRECT_SECONDS = 5
const DEFAULT_WELCOME_DESTINATION = "/"

const welcomeRouteApi = getRouteApi("/welcome")

export function WelcomePage() {
  const search = welcomeRouteApi.useSearch()
  const router = useRouter()
  const session = useSession()
  const destination = resolveSafeRedirect(
    search.redirect,
    DEFAULT_WELCOME_DESTINATION,
  )

  function continueToDestination() {
    void router.navigate({ href: destination, replace: true })
  }

  const countdown = useCountdown(
    WELCOME_REDIRECT_SECONDS,
    continueToDestination,
  )

  return (
    <AuthShell
      eyebrow="Account created"
      title={formatWelcomeTitle(session.user?.name)}
      description="You can now open support tickets and follow their progress."
      footer={
        <p
          aria-live="polite"
          className="font-mono text-xs text-muted-foreground"
        >
          {formatCountdownMessage(countdown.remainingSeconds)}
        </p>
      }
    >
      <Button
        type="button"
        className="min-h-11 w-full sm:min-h-9"
        onClick={continueToDestination}
      >
        Go to your home →
      </Button>
    </AuthShell>
  )
}

function formatWelcomeTitle(fullName: string | undefined): string {
  const firstName = getFirstName(fullName)

  return firstName.length > 0 ? `Welcome, ${firstName}` : "Welcome"
}

function getFirstName(fullName: string | undefined): string {
  if (fullName === undefined) {
    return ""
  }

  return fullName.trim().split(/\s+/, 1)[0] ?? ""
}

function formatCountdownMessage(remainingSeconds: number): string {
  if (remainingSeconds <= 0) {
    return "Taking you there now…"
  }

  const unit = remainingSeconds === 1 ? "second" : "seconds"

  return `Taking you there in ${String(remainingSeconds)} ${unit}…`
}
