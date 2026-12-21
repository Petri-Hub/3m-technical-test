import { useState } from "react"
import { keepPreviousData, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import {
  getGetTicketQueryKey,
  getListTicketsQueryKey,
  useCreateTicket,
  useListTickets,
} from "@/api/endpoints/tickets/tickets"
import {
  SortOrder,
  TicketSort,
  type ListTicketsParams,
  type NewTicket,
  type TicketDetail,
} from "@/api/model"
import { listTicketsQueryPageSizeMax } from "@/api/zod/tickets/tickets"
import { describeProblem } from "@/shared/lib/problem"
import { RecentTicketList } from "../components/RecentTicketList"
import { TicketComposer } from "../components/TicketComposer"

const RECENT_TICKETS_STEP = 5

export function EmployeeHomePage() {
  const queryClient = useQueryClient()
  const [visibleCount, setVisibleCount] = useState(RECENT_TICKETS_STEP)
  const recentTicketsQuery = useListTickets(recentTicketsParams(visibleCount), {
    query: { placeholderData: keepPreviousData },
  })
  const createTicketMutation = useCreateTicket()

  const recentTickets = recentTicketsQuery.data?.items ?? []
  const totalTickets = recentTicketsQuery.data?.total ?? 0
  const errorMessage = recentTicketsQuery.isError
    ? describeProblem(recentTicketsQuery.error)
    : null

  async function handleCreateTicket(values: NewTicket) {
    const ticket = await createTicket(values)

    cacheTicket(ticket)
    refreshTicketList()
    showCreatedToast(ticket)
  }

  async function createTicket(values: NewTicket): Promise<TicketDetail> {
    createTicketMutation.reset()

    return createTicketMutation.mutateAsync({ data: values })
  }

  function cacheTicket(ticket: TicketDetail) {
    queryClient.setQueryData(getGetTicketQueryKey(ticket.id), ticket)
  }

  function refreshTicketList() {
    void queryClient.invalidateQueries({ queryKey: getListTicketsQueryKey() })
  }

  function retryRecentTickets() {
    void recentTicketsQuery.refetch()
  }

  function showMoreTickets() {
    setVisibleCount((count) => nextVisibleCount(count))
  }

  return (
    <section className="space-y-10">
      <div className="-mx-4 -mt-8 border-b border-border bg-[image:var(--glow)] px-4 pt-10 pb-8 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <div className="mx-auto max-w-2xl">
          <p className="font-mono text-xs tracking-widest text-muted-foreground uppercase">
            Support portal
          </p>

          <h1 className="mt-2 text-3xl font-light tracking-tight text-foreground">
            How can we help?
          </h1>
        </div>
      </div>

      <div className="mx-auto max-w-2xl space-y-12">
        <TicketComposer onSubmit={handleCreateTicket} />

        <RecentTicketList
          tickets={recentTickets}
          loading={recentTicketsQuery.isPending}
          errorMessage={errorMessage}
          onRetry={retryRecentTickets}
          hasMore={hasMoreToShow(
            totalTickets,
            recentTickets.length,
            visibleCount,
          )}
          loadingMore={recentTicketsQuery.isPlaceholderData}
          onShowMore={showMoreTickets}
        />
      </div>
    </section>
  )
}

function recentTicketsParams(pageSize: number): ListTicketsParams {
  return {
    page: 1,
    page_size: pageSize,
    sort: TicketSort.created,
    order: SortOrder.desc,
  }
}

function nextVisibleCount(count: number): number {
  return Math.min(count + RECENT_TICKETS_STEP, listTicketsQueryPageSizeMax)
}

function hasMoreToShow(
  total: number,
  shown: number,
  visibleCount: number,
): boolean {
  return total > shown && visibleCount < listTicketsQueryPageSizeMax
}

function showCreatedToast(ticket: TicketDetail) {
  toast.success(`Ticket #${String(ticket.id)} created`)
}
