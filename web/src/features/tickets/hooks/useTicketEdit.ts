import { useQueryClient } from "@tanstack/react-query"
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

  const editTicketMutation = useEditTicket<
    EditTicketMutationError,
    EditContext
  >({
    mutation: {
      onMutate: async ({ data }) => {
        await cancelTicketQueries()

        const previous = readCachedTicket()
        cacheOptimisticEdit(data)

        return { previous }
      },
      onSuccess: (updatedTicket) => {
        cacheTicket(updatedTicket)
        onResolved?.()
        showUpdatedToast()
      },
      onError: (error, _variables, context) => {
        restoreTicketSnapshot(context?.previous)
        reportEditConflict(error)
      },
      onSettled: async () => {
        await refreshTicketQueries()
      },
    },
  })

  async function cancelTicketQueries() {
    await queryClient.cancelQueries({ queryKey: ticketKey })
  }

  function readCachedTicket(): TicketDetail | undefined {
    return queryClient.getQueryData<TicketDetail>(ticketKey)
  }

  function cacheOptimisticEdit(edit: TicketEdit) {
    queryClient.setQueryData<TicketDetail>(ticketKey, (ticket) =>
      applyOptimisticEdit(ticket, edit),
    )
  }

  function cacheTicket(ticket: TicketDetail) {
    queryClient.setQueryData(ticketKey, ticket)
  }

  function restoreTicketSnapshot(previous: TicketDetail | undefined) {
    if (previous !== undefined) {
      queryClient.setQueryData(ticketKey, previous)
    }
  }

  function reportEditConflict(error: EditTicketMutationError) {
    if (!isTicketConflict(error)) {
      return
    }

    const message = describeTicketConflict(error)
    onConflict?.(message)
    toast.error(message)
  }

  async function refreshTicketQueries() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ticketKey }),
      queryClient.invalidateQueries({ queryKey: getListTicketsQueryKey() }),
    ])
  }

  return editTicketMutation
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

function showUpdatedToast() {
  toast.success("Ticket updated")
}
