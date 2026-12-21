import { keepPreviousData } from "@tanstack/react-query"
import { getRouteApi, Link } from "@tanstack/react-router"
import { useListTickets } from "@/api/endpoints/tickets/tickets"
import { describeProblem } from "@/shared/lib/problem"
import { Button } from "@/shared/ui/button"
import { TicketFilters } from "../components/TicketFilters"
import { TicketListEmpty } from "../components/TicketListEmpty"
import { TicketListError } from "../components/TicketListError"
import { TicketPagination } from "../components/TicketPagination"
import { TicketTable } from "../components/TicketTable"
import {
  clearFilters,
  countActiveFilters,
  toListTicketsParams,
  type TicketListSearch,
} from "../model/search"

const ticketListRoute = getRouteApi("/tickets")

export function TicketListPage() {
  const search = ticketListRoute.useSearch()
  const navigate = ticketListRoute.useNavigate()
  const ticketListQuery = useListTickets(toListTicketsParams(search), {
    query: { placeholderData: keepPreviousData },
  })

  const tickets = ticketListQuery.data?.items ?? []
  const total = ticketListQuery.data?.total ?? 0
  const hasFilters = countActiveFilters(search) > 0

  function updateSearch(next: TicketListSearch) {
    void navigate({ search: next })
  }

  function changePage(page: number) {
    void navigate({
      search: (previous) => ({ ...previous, page }),
    })
  }

  function handleClearFilters() {
    updateSearch(clearFilters(search))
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
        total={ticketListQuery.isSuccess ? total : undefined}
        onChange={updateSearch}
      />

      {ticketListQuery.isError ? (
        <TicketListError
          message={describeProblem(ticketListQuery.error)}
          onRetry={() => {
            void ticketListQuery.refetch()
          }}
        />
      ) : ticketListQuery.isPending ? (
        <TicketTable tickets={[]} loading />
      ) : tickets.length === 0 ? (
        <TicketListEmpty
          hasFilters={hasFilters}
          searchQuery={search.search}
          hasTotalTickets={total > 0}
          onClearFilters={handleClearFilters}
          onResetPage={() => {
            changePage(1)
          }}
        />
      ) : (
        <TicketTable tickets={tickets} loading={false} />
      )}

      {ticketListQuery.isSuccess && total > 0 && (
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
