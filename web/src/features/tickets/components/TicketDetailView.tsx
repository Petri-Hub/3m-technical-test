import { useState } from "react"
import { useGetCurrentUser } from "@/api/endpoints/auth/auth"
import { useGetTicket } from "@/api/endpoints/tickets/tickets"
import type { TicketStatus } from "@/api/model"
import { ApiError } from "@/shared/lib/api"
import { describeProblem } from "@/shared/lib/problem"
import { useTicketEdit } from "../hooks/useTicketEdit"
import { useTicketTransition } from "../hooks/useTicketTransition"
import { isTicketConflict } from "../model/conflict"
import { canEditTicket, getAllowedTransitions } from "../model/workflow"
import { ConflictNotice } from "./ConflictNotice"
import { HistoryTimeline } from "./HistoryTimeline"
import { TicketContentCard } from "./TicketContentCard"
import { TicketDetailError } from "./TicketDetailError"
import { TicketDetailSkeleton } from "./TicketDetailSkeleton"
import type { TicketFormValues } from "./TicketForm"
import { TicketMetadataPanel } from "./TicketMetadataPanel"
import { TicketNotFound } from "./TicketNotFound"

export function TicketDetailView({ ticketId }: { ticketId: number }) {
  const [isEditing, setIsEditing] = useState(false)
  const [conflictMessage, setConflictMessage] = useState<string | null>(null)

  const currentUserQuery = useGetCurrentUser({ query: { retry: false } })
  const currentUser = currentUserQuery.data ?? null

  const {
    data: ticket,
    isPending,
    isError,
    error,
    refetch,
  } = useGetTicket(ticketId)

  const transitionMutation = useTicketTransition({
    ticketId,
    currentUser,
    onConflict: (message) => {
      setConflictMessage(message)
    },
    onResolved: () => {
      setConflictMessage(null)
    },
  })

  const editMutation = useTicketEdit({
    ticketId,
    onConflict: (message) => {
      setConflictMessage(message)
      setIsEditing(false)
    },
    onResolved: () => {
      setConflictMessage(null)
    },
  })

  if (isPending) {
    return <TicketDetailSkeleton />
  }

  if (isNotFoundError(error)) {
    return <TicketNotFound />
  }

  if (isError) {
    return (
      <TicketDetailError
        message={describeProblem(error)}
        onRetry={() => {
          void refetch()
        }}
      />
    )
  }

  const currentTicket = ticket
  const actions = getAllowedTransitions(currentTicket.status, currentUser)
  const canEdit = canEditTicket(currentTicket, currentUser)
  const showEditForm = isEditing && canEdit
  const pendingStatus: TicketStatus | null = transitionMutation.isPending
    ? transitionMutation.variables.data.to_status
    : null

  function handleTransition(toStatus: TicketStatus) {
    setConflictMessage(null)
    transitionMutation.mutate({
      ticketId: currentTicket.id,
      data: {
        to_status: toStatus,
        version: currentTicket.version,
      },
    })
  }

  async function handleEditTicket(values: TicketFormValues) {
    setConflictMessage(null)

    try {
      await editMutation.mutateAsync({
        ticketId: currentTicket.id,
        data: {
          title: values.title,
          description: values.description,
          category: values.category,
          priority: values.priority,
          version: currentTicket.version,
        },
      })
      setIsEditing(false)
    } catch (mutationError) {
      if (isTicketConflict(mutationError)) {
        setIsEditing(false)
        return
      }

      throw mutationError
    }
  }

  return (
    <div className="space-y-6">
      {conflictMessage !== null && (
        <ConflictNotice
          message={conflictMessage}
          onDismiss={() => {
            setConflictMessage(null)
          }}
        />
      )}

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-8">
        <div className="order-2 min-w-0 space-y-6 lg:order-1">
          <TicketContentCard
            ticket={ticket}
            canEdit={canEdit}
            showEditForm={showEditForm}
            onStartEdit={() => {
              setConflictMessage(null)
              setIsEditing(true)
            }}
            onCancelEdit={() => {
              setIsEditing(false)
            }}
            onSubmitEdit={handleEditTicket}
          />

          <HistoryTimeline history={ticket.history} />
        </div>

        <div className="order-1 lg:order-2">
          <TicketMetadataPanel
            ticket={ticket}
            actions={actions}
            pendingStatus={pendingStatus}
            onTransition={handleTransition}
          />
        </div>
      </div>
    </div>
  )
}

function isNotFoundError(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404
}
