import { useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import {
  getGetTicketQueryKey,
  getListTicketsQueryKey,
  useTransitionTicket,
  type TransitionTicketMutationError,
} from "@/api/endpoints/tickets/tickets"
import type { TicketDetail, TicketStatus, UserProfile } from "@/api/model"
import { describeProblem } from "@/shared/lib/problem"
import { describeTicketConflict, isTicketConflict } from "../model/conflict"
import { statusLabels } from "../model/metadata"
import { findWorkflowAction } from "../model/workflow"

interface UseTicketTransitionOptions {
  ticketId: number
  currentUser: UserProfile | null
  onConflict?: (message: string) => void
  onResolved?: () => void
}

interface TransitionContext {
  previous: TicketDetail | undefined
}

export function useTicketTransition({
  ticketId,
  currentUser,
  onConflict,
  onResolved,
}: UseTicketTransitionOptions) {
  const queryClient = useQueryClient()
  const ticketKey = getGetTicketQueryKey(ticketId)

  const transitionTicketMutation = useTransitionTicket<
    TransitionTicketMutationError,
    TransitionContext
  >({
    mutation: {
      onMutate: async ({ data }) => {
        await cancelTicketQueries()

        const previous = readCachedTicket()
        cacheOptimisticStatus(data.to_status)

        return { previous }
      },
      onSuccess: (updatedTicket) => {
        cacheTicket(updatedTicket)
        onResolved?.()
        showTransitionToast(updatedTicket)
      },
      onError: (error, _variables, context) => {
        restoreTicketSnapshot(context?.previous)
        reportTransitionError(error)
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

  function cacheOptimisticStatus(toStatus: TicketStatus) {
    queryClient.setQueryData<TicketDetail>(ticketKey, (ticket) =>
      applyOptimisticStatus(ticket, toStatus, currentUser),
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

  function reportTransitionError(error: TransitionTicketMutationError) {
    if (isTicketConflict(error)) {
      const message = describeTicketConflict(error)
      onConflict?.(message)
      toast.error(message)
      return
    }

    toast.error(describeProblem(error))
  }

  async function refreshTicketQueries() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ticketKey }),
      queryClient.invalidateQueries({ queryKey: getListTicketsQueryKey() }),
    ])
  }

  return transitionTicketMutation
}

function applyOptimisticStatus(
  ticket: TicketDetail | undefined,
  toStatus: TicketStatus,
  currentUser: UserProfile | null,
): TicketDetail | undefined {
  if (ticket === undefined) {
    return undefined
  }

  const move = findWorkflowAction(ticket.status, toStatus)
  const assignee =
    move?.claims && currentUser !== null
      ? { id: currentUser.id, name: currentUser.name }
      : ticket.assignee

  return {
    ...ticket,
    status: toStatus,
    assignee,
  }
}

function showTransitionToast(ticket: TicketDetail) {
  toast.success(`Ticket moved to ${statusLabels[ticket.status]}`)
}
