import { getRouteApi, Link } from "@tanstack/react-router"
import { useListTickets } from "@/api/endpoints/tickets/tickets"
import { Button } from "@/shared/ui/button"
import { TicketFilters } from "../components/TicketFilters"
import { TicketPagination } from "../components/TicketPagination"
import { TicketTable } from "../components/TicketTable"
import { describeTicketError } from "../model/problemDetails"
import {
  countActiveFilters,
  toListTicketsParams,
  type TicketListSearch,
} from "../model/search"

const ticketListRoute = getRouteApi("/tickets")

export function TicketListPage() {
  const search = ticketListRoute.useSearch()
  const navigate = ticketListRoute.useNavigate()
  const { data, isPending, isError, error, refetch } = useListTickets(
    toListTicketsParams(search),
  )

  const tickets = data?.items ?? []
  const total = data?.total ?? 0
  const hasFilters = countActiveFilters(search) > 0

  function updateSearch(next: TicketListSearch) {
    void navigate({ search: next })
  }

  function changePage(page: number) {
    void navigate({
      search: (previous) => ({ ...previous, page }),
    })
  }

  function clearFilters() {
    updateSearch({
      ...search,
      status: [],
      category: [],
      priority: [],
      page: 1,
    })
  }

  return (
    <section className="space-y-6">
      <div className="-mx-4 -mt-8 border-b border-border bg-[image:var(--glow)] px-4 pt-8 pb-6 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-mono text-xs tracking-widest text-muted-foreground uppercase">
              Support queue
            </p>
            <h1 className="mt-2 text-3xl font-light tracking-tight text-foreground">
              Tickets
            </h1>
          </div>

          <Button
            asChild
            className="min-h-11 self-start sm:min-h-9 sm:self-auto"
          >
            <Link to="/tickets/new">New ticket →</Link>
          </Button>
        </div>
      </div>

      <TicketFilters
        value={search}
        total={isPending || isError ? undefined : total}
        onChange={updateSearch}
      />

      {isError ? (
        <TicketListError
          message={
            describeTicketError(error, "Could not load tickets.").message
          }
          onRetry={() => {
            void refetch()
          }}
        />
      ) : isPending ? (
        <TicketTable tickets={[]} loading />
      ) : tickets.length === 0 ? (
        <TicketListEmpty
          hasFilters={hasFilters}
          hasTotalTickets={total > 0}
          onClearFilters={clearFilters}
          onResetPage={() => {
            changePage(1)
          }}
        />
      ) : (
        <TicketTable tickets={tickets} loading={false} />
      )}

      {!isPending && !isError && total > 0 && (
        <TicketPagination
          page={search.page}
          pageSize={search.page_size}
          total={total}
          onPageChange={changePage}
        />
      )}
    </section>
  )
}

function TicketListEmpty({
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

function TicketListError({
  message,
  onRetry,
}: {
  message: string
  onRetry: () => void
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-4 border border-destructive/40 bg-card px-6 py-12 text-center"
    >
      <div className="space-y-1">
        <p className="font-mono text-xs tracking-wider text-destructive uppercase">
          Unable to load queue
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
