import { Button } from "@/shared/ui/button"

interface TicketListErrorProps {
  heading?: string
  message: string
  onRetry: () => void
}

export function TicketListError({
  heading = "Unable to load queue",
  message,
  onRetry,
}: TicketListErrorProps) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-4 border border-destructive/40 bg-card px-6 py-12 text-center"
    >
      <div className="space-y-1">
        <p className="font-mono text-xs tracking-wider text-destructive uppercase">
          {heading}
        </p>
        <p className="text-sm text-foreground">{message}</p>
      </div>

      <Button
        type="button"
        variant="outline"
        className="min-h-11 sm:min-h-9"
        onClick={onRetry}
      >
        Try again
      </Button>
    </div>
  )
}
