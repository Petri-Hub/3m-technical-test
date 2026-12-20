import { useQueryClient, type QueryClient } from "@tanstack/react-query"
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

  return useTransitionTicket<TransitionTicketMutationError, TransitionContext>({
    mutation: {
      onMutate: async ({ data }) => {
        await queryClient.cancelQueries({ queryKey: ticketKey })

        const previous = queryClient.getQueryData<TicketDetail>(ticketKey)

        queryClient.setQueryData<TicketDetail>(ticketKey, (ticket) =>
          applyOptimisticStatus(ticket, data.to_status, currentUser),
        )

        return { previous }
      },
      onSuccess: (updatedTicket) => {
        queryClient.setQueryData(ticketKey, updatedTicket)
        onResolved?.()
        toast.success(`Ticket moved to ${statusLabels[updatedTicket.status]}`)
      },
      onError: (error, _variables, context) => {
        restoreTicketSnapshot(queryClient, ticketKey, context?.previous)
        reportTransitionError(error, onConflict)
      },
      onSettled: async () => {
        await invalidateTicketQueries(queryClient, ticketKey)
      },
    },
  })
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

function restoreTicketSnapshot(
  queryClient: QueryClient,
  ticketKey: ReturnType<typeof getGetTicketQueryKey>,
  previous: TicketDetail | undefined,
) {
  if (previous !== undefined) {
    queryClient.setQueryData(ticketKey, previous)
  }
}

function reportTransitionError(
  error: TransitionTicketMutationError,
  onConflict?: (message: string) => void,
) {
  if (isTicketConflict(error)) {
    const message = describeTicketConflict(error)
    onConflict?.(message)
    toast.error(message)
    return
  }

  toast.error(describeProblem(error))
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
