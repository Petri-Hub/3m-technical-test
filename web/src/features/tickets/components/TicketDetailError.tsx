import { Link } from "@tanstack/react-router"
import { Button } from "@/shared/ui/button"

export function TicketDetailError({
  message,
  onRetry,
}: {
  message: string
  onRetry: () => void
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-start gap-4 border border-destructive/40 bg-card p-8"
    >
      <div className="space-y-1.5">
        <p className="font-mono text-xs tracking-wider text-destructive uppercase">
          Unable to load ticket
        </p>

        <h1 className="text-2xl font-light tracking-tight text-foreground">
          Could not load ticket
        </h1>

        <p className="text-sm text-muted-foreground">{message}</p>
      </div>

      <div className="flex flex-wrap gap-3">
        <Button
          type="button"
          variant="outline"
          className="min-h-11 sm:min-h-9"
          onClick={onRetry}
        >
          Try again
        </Button>

        <Button asChild variant="ghost" className="min-h-11 sm:min-h-9">
          <Link to="/tickets">Back to tickets</Link>
        </Button>
      </div>
    </div>
  )
}
