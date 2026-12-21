import { Link } from "@tanstack/react-router"
import type { TicketSummary } from "@/api/model"
import { Button } from "@/shared/ui/button"
import { RecentTicketCard } from "./RecentTicketCard"
import { RecentTicketListSkeleton } from "./RecentTicketListSkeleton"
import { TicketListError } from "./TicketListError"

interface RecentTicketListProps {
  tickets: readonly TicketSummary[]
  loading: boolean
  errorMessage: string | null
  onRetry: () => void
  hasMore: boolean
  loadingMore: boolean
  onShowMore: () => void
}

export function RecentTicketList({
  tickets,
  loading,
  errorMessage,
  onRetry,
  hasMore,
  loadingMore,
  onShowMore,
}: RecentTicketListProps) {
  return (
    <section aria-labelledby="recent-tickets-heading" className="space-y-4">
      <h2
        id="recent-tickets-heading"
        className="font-mono text-xs tracking-widest text-muted-foreground uppercase"
      >
        Recent tickets
      </h2>

      {errorMessage !== null ? (
        <TicketListError
          heading="Unable to load tickets"
          message={errorMessage}
          onRetry={onRetry}
        />
      ) : loading ? (
        <RecentTicketListSkeleton />
      ) : tickets.length === 0 ? (
        <div className="border border-border bg-card px-6 py-10 text-center">
          <p className="text-sm text-muted-foreground">
            No tickets yet. Describe a problem above to open your first one.
          </p>
        </div>
      ) : (
        <ul aria-label="Recent tickets" className="space-y-2.5">
          {tickets.map((ticket) => (
            <li key={ticket.id}>
              <RecentTicketCard ticket={ticket} />
            </li>
          ))}
        </ul>
      )}

      {hasMore && (
        <Button
          type="button"
          variant="outline"
          disabled={loadingMore}
          onClick={onShowMore}
          className="min-h-11 w-full sm:min-h-9"
        >
          {loadingMore ? "Loading..." : "Show more"}
        </Button>
      )}

      <div>
        <Link
          to="/tickets"
          className="focus-ring inline-flex min-h-11 items-center font-mono text-xs tracking-wider text-muted-foreground uppercase transition-colors hover:text-foreground sm:min-h-0"
        >
          All your tickets →
        </Link>
      </div>
    </section>
  )
}
