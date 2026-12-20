import { getRouteApi, Link } from "@tanstack/react-router"

const ticketDetailRoute = getRouteApi("/tickets/$ticketId")

export function TicketDetailPage() {
  const { ticketId } = ticketDetailRoute.useParams()

  return (
    <section className="space-y-6">
      <div className="-mx-4 -mt-8 border-b border-border bg-[image:var(--glow)] px-4 pt-8 pb-6 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <Link
          to="/tickets"
          className="focus-ring inline-flex min-h-11 items-center font-mono text-xs tracking-wider text-muted-foreground uppercase transition-colors hover:text-foreground sm:min-h-0"
        >
          ← Back to tickets
        </Link>

        <p className="mt-3 font-mono text-xs tracking-widest text-muted-foreground uppercase">
          Ticket detail
        </p>

        <h1 className="mt-2 font-mono text-3xl font-light tracking-tight text-foreground tabular-nums">
          #{ticketId}
        </h1>
      </div>

      <div className="border border-border bg-card px-6 py-10">
        <p className="text-sm text-muted-foreground">
          Full ticket detail, history timeline and status actions arrive in the
          next package.
        </p>
      </div>
    </section>
  )
}
