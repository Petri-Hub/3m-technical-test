import { Link } from "@tanstack/react-router"
import { Button } from "@/shared/ui/button"

export function TicketListEmpty({
  hasFilters,
  hasTotalTickets,
  onClearFilters,
  onResetPage,
}: {
  hasFilters: boolean
  hasTotalTickets: boolean
  onClearFilters: () => void
  onResetPage: () => void
}) {
  if (hasTotalTickets) {
    return (
      <div className="flex flex-col items-center gap-4 border border-border bg-card px-6 py-12 text-center">
        <p className="text-sm text-foreground">No tickets on this page.</p>
        <Button
          type="button"
          variant="outline"
          className="min-h-11 sm:min-h-9"
          onClick={onResetPage}
        >
          Back to page 1
        </Button>
      </div>
    )
  }

  if (hasFilters) {
    return (
      <div className="flex flex-col items-center gap-4 border border-border bg-card px-6 py-12 text-center">
        <p className="text-sm text-foreground">
          No tickets match the active filters.
        </p>
        <Button
          type="button"
          variant="outline"
          className="min-h-11 sm:min-h-9"
          onClick={onClearFilters}
        >
          Clear filters
        </Button>
      </div>
    )
  }

  return (
    <div className="flex flex-col items-center gap-4 border border-border bg-card px-6 py-12 text-center">
      <p className="text-sm text-foreground">No tickets yet.</p>
      <Button asChild className="min-h-11 sm:min-h-9">
        <Link to="/tickets/new">New ticket →</Link>
      </Button>
    </div>
  )
}
