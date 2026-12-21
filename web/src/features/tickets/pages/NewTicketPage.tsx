import { useQueryClient } from "@tanstack/react-query"
import { useNavigate } from "@tanstack/react-router"
import { toast } from "sonner"
import { useGetCurrentUser } from "@/api/endpoints/auth/auth"
import {
  getGetTicketQueryKey,
  getListTicketsQueryKey,
  useCreateTicket,
} from "@/api/endpoints/tickets/tickets"
import type { NewTicket, TicketDetail } from "@/api/model"
import { BackLink } from "../components/BackLink"
import { TicketComposer } from "../components/TicketComposer"
import { backLinkFor } from "../model/backLink"

export function NewTicketPage() {
  const navigate = useNavigate()
  const currentUserQuery = useGetCurrentUser({ query: { retry: false } })
  const queryClient = useQueryClient()
  const createTicketMutation = useCreateTicket()

  async function handleCreateTicket(values: NewTicket) {
    const ticket = await createTicket(values)

    cacheTicket(ticket)
    refreshTicketList()
    showCreatedToast(ticket)

    await openTicket(ticket)
  }

  async function createTicket(values: NewTicket): Promise<TicketDetail> {
    return createTicketMutation.mutateAsync({ data: values })
  }

  function cacheTicket(ticket: TicketDetail) {
    queryClient.setQueryData(getGetTicketQueryKey(ticket.id), ticket)
  }

  function refreshTicketList() {
    void queryClient.invalidateQueries({ queryKey: getListTicketsQueryKey() })
  }

  async function openTicket(ticket: TicketDetail) {
    await navigate({
      to: "/tickets/$ticketId",
      params: { ticketId: String(ticket.id) },
    })
  }

  return (
    <section className="space-y-6">
      <div className="-mx-4 -mt-8 border-b border-border bg-[image:var(--glow)] px-4 pt-10 pb-8 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <BackLink target={backLinkFor(currentUserQuery.data?.role)} />

        <p className="mt-10 font-mono text-xs tracking-widest text-muted-foreground uppercase">
          New request
        </p>

        <h1 className="mt-2 text-3xl font-light tracking-tight text-foreground">
          New ticket
        </h1>
      </div>

      <div className="max-w-2xl">
        <TicketComposer onSubmit={handleCreateTicket} />
      </div>
    </section>
  )
}

function showCreatedToast(ticket: TicketDetail) {
  toast.success(`Ticket #${String(ticket.id)} created`)
}
