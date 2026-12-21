import { useState } from "react"
import { useGetCurrentUser } from "@/api/endpoints/auth/auth"
import { useGetTicket } from "@/api/endpoints/tickets/tickets"
import type {
  Category,
  Priority,
  TicketClassification,
  TicketStatus,
} from "@/api/model"
import { isApiError } from "@/shared/lib/api"
import { describeProblem } from "@/shared/lib/problem"
import { useTicketClassification } from "../hooks/useTicketClassification"
import { useTicketEdit } from "../hooks/useTicketEdit"
import { useTicketTransition } from "../hooks/useTicketTransition"
import { isTicketConflict } from "../model/conflict"
import {
  canEditTicket,
  canReclassifyTicket,
  getAllowedTransitions,
  needsConfirmation,
} from "../model/workflow"
import { ConfirmCloseDialog } from "./ConfirmCloseDialog"
import { ConflictNotice } from "./ConflictNotice"
import { HistoryTimeline } from "./HistoryTimeline"
import { TicketContentCard } from "./TicketContentCard"
import { TicketDetailError } from "./TicketDetailError"
import { TicketDetailSkeleton } from "./TicketDetailSkeleton"
import type { TicketEditValues } from "./TicketEditForm"
import { TicketMetadataPanel } from "./TicketMetadataPanel"
import { TicketNotFound } from "./TicketNotFound"

export function TicketDetailView({ ticketId }: { ticketId: number }) {
  const [isEditing, setIsEditing] = useState(false)
  const [conflictMessage, setConflictMessage] = useState<string | null>(null)
  const [statusToConfirm, setStatusToConfirm] = useState<TicketStatus | null>(
    null,
  )

  const currentUserQuery = useGetCurrentUser({ query: { retry: false } })
  const currentUser = currentUserQuery.data ?? null

  const ticketQuery = useGetTicket(ticketId)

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

  const classificationMutation = useTicketClassification({
    ticketId,
    onConflict: (message) => {
      setConflictMessage(message)
    },
    onResolved: () => {
      setConflictMessage(null)
    },
  })

  if (ticketQuery.isPending) {
    return <TicketDetailSkeleton />
  }

  if (isNotFoundError(ticketQuery.error)) {
    return <TicketNotFound />
  }

  if (ticketQuery.isError) {
    return (
      <TicketDetailError
        message={describeProblem(ticketQuery.error)}
        onRetry={() => {
          void ticketQuery.refetch()
        }}
      />
    )
  }

  const ticket = ticketQuery.data
  const actions = getAllowedTransitions(ticket.status, currentUser)
  const canEdit = canEditTicket(ticket, currentUser)
  const canReclassify = canReclassifyTicket(ticket, currentUser)
  const canChangeClassification = canReclassify || canEdit
  const showEditForm = isEditing && canEdit
  const pendingStatus: TicketStatus | null = transitionMutation.isPending
    ? transitionMutation.variables.data.to_status
    : null

  function handleTransition(toStatus: TicketStatus) {
    if (needsConfirmation(toStatus)) {
      setStatusToConfirm(toStatus)
      return
    }

    transitionTo(toStatus)
  }

  function confirmTransition() {
    if (statusToConfirm !== null) {
      transitionTo(statusToConfirm)
    }

    setStatusToConfirm(null)
  }

  function transitionTo(toStatus: TicketStatus) {
    clearConflictNotice()
    transitionMutation.mutate({
      ticketId: ticket.id,
      data: {
        to_status: toStatus,
        version: ticket.version,
      },
    })
  }

  function handleChangeCategory(category: Category) {
    clearConflictNotice()
    saveClassification({ category, version: ticket.version })
  }

  function handleChangePriority(priority: Priority) {
    clearConflictNotice()
    saveClassification({ priority, version: ticket.version })
  }

  function saveClassification(data: TicketClassification) {
    if (canReclassify) {
      classificationMutation.mutate({ ticketId: ticket.id, data })
      return
    }

    editMutation.mutate({ ticketId: ticket.id, data })
  }

  async function handleEditTicket(values: TicketEditValues) {
    clearConflictNotice()

    try {
      await saveTicketEdit(values)
      closeEditForm()
    } catch (mutationError) {
      if (isTicketConflict(mutationError)) {
        closeEditForm()
        return
      }

      throw mutationError
    }
  }

  function clearConflictNotice() {
    setConflictMessage(null)
  }

  async function saveTicketEdit(values: TicketEditValues) {
    await editMutation.mutateAsync({
      ticketId: ticket.id,
      data: {
        title: values.title,
        description: values.description,
        version: ticket.version,
      },
    })
  }

  function closeEditForm() {
    setIsEditing(false)
  }

  return (
    <div className="space-y-6">
      <ConfirmCloseDialog
        open={statusToConfirm !== null}
        onConfirm={confirmTransition}
        onCancel={() => {
          setStatusToConfirm(null)
        }}
      />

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
            canReclassify={canChangeClassification}
            isReclassifying={
              classificationMutation.isPending || editMutation.isPending
            }
            onTransition={handleTransition}
            onChangeCategory={handleChangeCategory}
            onChangePriority={handleChangePriority}
          />
        </div>
      </div>
    </div>
  )
}

function isNotFoundError(error: unknown): boolean {
  return isApiError(error) && error.status === 404
}
