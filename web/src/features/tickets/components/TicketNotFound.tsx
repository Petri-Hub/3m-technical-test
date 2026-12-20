import { Link } from "@tanstack/react-router"
import { Button } from "@/shared/ui/button"

export function TicketNotFound() {
  return (
    <div className="max-w-lg border border-border bg-card p-8">
      <p className="font-mono text-xs tracking-widest text-muted-foreground uppercase">
        404 · Not found
      </p>

      <h1 className="mt-2 text-2xl font-light tracking-tight text-foreground">
        Ticket not found
      </h1>

      <p className="mt-3 text-sm text-muted-foreground">
        This ticket does not exist or you do not have access to view it.
      </p>

      <div className="mt-6">
        <Button asChild className="min-h-11 sm:min-h-9">
          <Link to="/tickets">Back to tickets →</Link>
        </Button>
      </div>
    </div>
  )
}
