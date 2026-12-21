import { useQueryClient } from "@tanstack/react-query"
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
import { describeProblem } from "@/shared/lib/problem"
import { RecentTicketList } from "../components/RecentTicketList"
import { TicketComposer } from "../components/TicketComposer"

const RECENT_TICKETS_PARAMS: ListTicketsParams = {
  page: 1,
  page_size: 5,
  sort: TicketSort.created,
  order: SortOrder.desc,
}

export function EmployeeHomePage() {
  const queryClient = useQueryClient()
  const recentTicketsQuery = useListTickets(RECENT_TICKETS_PARAMS)
  const createTicketMutation = useCreateTicket()

  const recentTickets = recentTicketsQuery.data?.items ?? []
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
        />
      </div>
    </section>
  )
}

function showCreatedToast(ticket: TicketDetail) {
  toast.success(`Ticket #${String(ticket.id)} created`)
}
