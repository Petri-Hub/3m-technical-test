import { useState } from "react"
import { getRouteApi, Link } from "@tanstack/react-router"
import { useGetCurrentUser } from "@/api/endpoints/auth/auth"
import { useGetTicket } from "@/api/endpoints/tickets/tickets"
import type { TicketDetail, TicketStatus } from "@/api/model"
import { ApiError } from "@/shared/lib/api"
import { describeProblem } from "@/shared/lib/problem"
import { Button } from "@/shared/ui/button"
import { HistoryTimeline } from "../components/HistoryTimeline"
import { TicketDetailSkeleton } from "../components/TicketDetailSkeleton"
import { TicketForm, type TicketFormValues } from "../components/TicketForm"
import { TicketMetadataPanel } from "../components/TicketMetadataPanel"
import { useTicketEdit } from "../hooks/useTicketEdit"
import { useTicketTransition } from "../hooks/useTicketTransition"
import { isTicketConflict } from "../model/conflict"
import { canEditTicket, getAllowedTransitions } from "../model/workflow"

const ticketDetailRoute = getRouteApi("/tickets/$ticketId")
const POSITIVE_INTEGER_PATTERN = /^[1-9]\d*$/

export function TicketDetailPage() {
  const { ticketId: rawTicketId } = ticketDetailRoute.useParams()
  const ticketId = parseTicketId(rawTicketId)

  return (
    <section className="space-y-6">
      <BackToTicketsLink />

      {ticketId === null ? (
        <TicketNotFound />
      ) : (
        <TicketDetailView key={ticketId} ticketId={ticketId} />
      )}
    </section>
  )
}

function TicketDetailView({ ticketId }: { ticketId: number }) {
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

function TicketContentCard({
  ticket,
  canEdit,
  showEditForm,
  onStartEdit,
  onCancelEdit,
  onSubmitEdit,
}: {
  ticket: TicketDetail
  canEdit: boolean
  showEditForm: boolean
  onStartEdit: () => void
  onCancelEdit: () => void
  onSubmitEdit: (values: TicketFormValues) => Promise<void>
}) {
  return (
    <article className="border border-border bg-card">
      <div className="flex flex-col gap-4 border-b border-border bg-[image:var(--glow)] px-6 py-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="font-mono text-xs tracking-widest text-muted-foreground uppercase tabular-nums">
            Ticket #{ticket.id}
          </p>

          <h1 className="mt-1.5 text-2xl font-light tracking-tight break-words text-foreground sm:text-3xl">
            {ticket.title}
          </h1>
        </div>

        {canEdit && !showEditForm && (
          <Button
            type="button"
            variant="outline"
            onClick={onStartEdit}
            className="min-h-11 shrink-0 self-start sm:min-h-8"
          >
            Edit
          </Button>
        )}
      </div>

      {showEditForm ? (
        <TicketForm
          key={ticket.version}
          defaultValues={{
            title: ticket.title,
            description: ticket.description,
            category: ticket.category,
            priority: ticket.priority,
          }}
          version={ticket.version}
          submitLabel="Save changes →"
          pendingLabel="Saving..."
          onCancel={onCancelEdit}
          onSubmit={onSubmitEdit}
          className="border-0"
        />
      ) : (
        <div className="px-6 py-5">
          <h2 className="font-mono text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
            Description
          </h2>

          <p className="mt-3 text-sm leading-relaxed break-words whitespace-pre-wrap text-foreground">
            {ticket.description}
          </p>
        </div>
      )}
    </article>
  )
}

function ConflictNotice({
  message,
  onDismiss,
}: {
  message: string
  onDismiss: () => void
}) {
  return (
    <div
      role="alert"
      className="flex flex-col gap-3 border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive sm:flex-row sm:items-center sm:justify-between"
    >
      <p>{message}</p>

      <Button
        type="button"
        variant="ghost"
        size="xs"
        onClick={onDismiss}
        className="min-h-11 shrink-0 self-start text-destructive hover:text-destructive sm:min-h-6 sm:self-auto"
      >
        Dismiss
      </Button>
    </div>
  )
}

function TicketNotFound() {
  return (
    <div className="max-w-lg border border-border bg-card p-8">
      <p className="font-mono text-xs tracking-widest text-muted-foreground uppercase">
        404 · Not found
      </p>

      <h1 className="mt-2 text-2xl font-light tracking-tight text-foreground">
        Ticket not found
      </h1>

      <p className="mt-3 text-sm text-muted-foreground">
        This ticket does not exist or you do not have access to view it.
      </p>

      <div className="mt-6">
        <Button asChild className="min-h-11 sm:min-h-9">
          <Link to="/tickets">Back to tickets →</Link>
        </Button>
      </div>
    </div>
  )
}

function TicketDetailError({
  message,
  onRetry,
}: {
  message: string
  onRetry: () => void
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-start gap-4 border border-destructive/40 bg-card p-8"
    >
      <div className="space-y-1.5">
        <p className="font-mono text-xs tracking-wider text-destructive uppercase">
          Unable to load ticket
        </p>

        <h1 className="text-2xl font-light tracking-tight text-foreground">
          Could not load ticket
        </h1>

        <p className="text-sm text-muted-foreground">{message}</p>
      </div>

      <div className="flex flex-wrap gap-3">
        <Button
          type="button"
          variant="outline"
          className="min-h-11 sm:min-h-9"
          onClick={onRetry}
        >
          Try again
        </Button>

        <Button asChild variant="ghost" className="min-h-11 sm:min-h-9">
          <Link to="/tickets">Back to tickets</Link>
        </Button>
      </div>
    </div>
  )
}

function BackToTicketsLink() {
  return (
    <div>
      <Link
        to="/tickets"
        className="focus-ring inline-flex min-h-11 items-center font-mono text-xs tracking-wider text-muted-foreground uppercase transition-colors hover:text-foreground sm:min-h-0"
      >
        ← Back to tickets
      </Link>
    </div>
  )
}

function parseTicketId(raw: string): number | null {
  if (!POSITIVE_INTEGER_PATTERN.test(raw)) {
    return null
  }

  const parsed = Number(raw)

  return Number.isSafeInteger(parsed) ? parsed : null
}

function isNotFoundError(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404
}
