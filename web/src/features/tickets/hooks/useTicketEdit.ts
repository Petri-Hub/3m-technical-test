import { useQueryClient, type QueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import {
  getGetTicketQueryKey,
  getListTicketsQueryKey,
  useEditTicket,
  type EditTicketMutationError,
} from "@/api/endpoints/tickets/tickets"
import type { TicketDetail, TicketEdit } from "@/api/model"
import { describeTicketConflict, isTicketConflict } from "../model/conflict"

interface UseTicketEditOptions {
  ticketId: number
  onConflict?: (message: string) => void
  onResolved?: () => void
}

interface EditContext {
  previous: TicketDetail | undefined
}

export function useTicketEdit({
  ticketId,
  onConflict,
  onResolved,
}: UseTicketEditOptions) {
  const queryClient = useQueryClient()
  const ticketKey = getGetTicketQueryKey(ticketId)

  return useEditTicket<EditTicketMutationError, EditContext>({
    mutation: {
      onMutate: async ({ data }) => {
        await queryClient.cancelQueries({ queryKey: ticketKey })

        const previous = queryClient.getQueryData<TicketDetail>(ticketKey)

        queryClient.setQueryData<TicketDetail>(ticketKey, (ticket) =>
          applyOptimisticEdit(ticket, data),
        )

        return { previous }
      },
      onSuccess: (updatedTicket) => {
        queryClient.setQueryData(ticketKey, updatedTicket)
        onResolved?.()
        toast.success("Ticket updated")
      },
      onError: (error, _variables, context) => {
        restoreTicketSnapshot(queryClient, ticketKey, context?.previous)

        if (isTicketConflict(error)) {
          const message = describeTicketConflict(error)
          onConflict?.(message)
          toast.error(message)
        }
      },
      onSettled: async () => {
        await invalidateTicketQueries(queryClient, ticketKey)
      },
    },
  })
}

function applyOptimisticEdit(
  ticket: TicketDetail | undefined,
  edit: TicketEdit,
): TicketDetail | undefined {
  if (ticket === undefined) {
    return undefined
  }

  return {
    ...ticket,
    title: edit.title ?? ticket.title,
    description: edit.description ?? ticket.description,
    category: edit.category ?? ticket.category,
    priority: edit.priority ?? ticket.priority,
  }
}

function restoreTicketSnapshot(
  queryClient: QueryClient,
  ticketKey: ReturnType<typeof getGetTicketQueryKey>,
  previous: TicketDetail | undefined,
) {
  if (previous !== undefined) {
    queryClient.setQueryData(ticketKey, previous)
  }
}

async function invalidateTicketQueries(
  queryClient: QueryClient,
  ticketKey: ReturnType<typeof getGetTicketQueryKey>,
) {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: ticketKey }),
    queryClient.invalidateQueries({ queryKey: getListTicketsQueryKey() }),
  ])
}
