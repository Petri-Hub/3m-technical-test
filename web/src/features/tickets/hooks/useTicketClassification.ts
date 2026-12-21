import { useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import {
  getGetTicketQueryKey,
  getListTicketsQueryKey,
  useClassifyTicket,
  type ClassifyTicketMutationError,
} from "@/api/endpoints/tickets/tickets"
import type { TicketClassification, TicketDetail } from "@/api/model"
import { describeProblem } from "@/shared/lib/problem"
import { describeTicketConflict, isTicketConflict } from "../model/conflict"
import { categoryLabels, priorityLabels } from "../model/metadata"

interface UseTicketClassificationOptions {
  ticketId: number
  onConflict?: (message: string) => void
  onResolved?: () => void
}

interface ClassificationContext {
  previous: TicketDetail | undefined
}

export function useTicketClassification({
  ticketId,
  onConflict,
  onResolved,
}: UseTicketClassificationOptions) {
  const queryClient = useQueryClient()
  const ticketKey = getGetTicketQueryKey(ticketId)

  const classifyTicketMutation = useClassifyTicket<
    ClassifyTicketMutationError,
    ClassificationContext
  >({
    mutation: {
      onMutate: async ({ data }) => {
        await cancelTicketQueries()

        const previous = readCachedTicket()
        cacheOptimisticClassification(data)

        return { previous }
      },
      onSuccess: (updatedTicket, variables) => {
        cacheTicket(updatedTicket)
        onResolved?.()
        showClassificationToast(updatedTicket, variables.data)
      },
      onError: (error, _variables, context) => {
        restoreTicketSnapshot(context?.previous)
        reportClassificationError(error)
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

  function cacheOptimisticClassification(classification: TicketClassification) {
    queryClient.setQueryData<TicketDetail>(ticketKey, (ticket) =>
      applyOptimisticClassification(ticket, classification),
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

  function reportClassificationError(error: ClassifyTicketMutationError) {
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

  return classifyTicketMutation
}

function applyOptimisticClassification(
  ticket: TicketDetail | undefined,
  classification: TicketClassification,
): TicketDetail | undefined {
  if (ticket === undefined) {
    return undefined
  }

  return {
    ...ticket,
    category: classification.category ?? ticket.category,
    priority: classification.priority ?? ticket.priority,
  }
}

function showClassificationToast(
  ticket: TicketDetail,
  classification: TicketClassification,
) {
  if (isPriorityOnlyChange(classification)) {
    toast.success(`Priority set to ${priorityLabels[ticket.priority]}`)
    return
  }

  if (isCategoryOnlyChange(classification)) {
    toast.success(`Category set to ${categoryLabels[ticket.category]}`)
    return
  }

  toast.success(
    `Classification set to ${categoryLabels[ticket.category]} · ${priorityLabels[ticket.priority]}`,
  )
}

function isPriorityOnlyChange(classification: TicketClassification): boolean {
  return classification.priority != null && classification.category == null
}

function isCategoryOnlyChange(classification: TicketClassification): boolean {
  return classification.category != null && classification.priority == null
}
