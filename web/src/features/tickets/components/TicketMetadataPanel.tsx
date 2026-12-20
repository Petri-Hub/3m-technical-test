import type { ReactNode } from "react"
import type { TicketDetail, TicketStatus } from "@/api/model"
import { Button } from "@/shared/ui/button"
import { categoryLabels } from "../model/metadata"
import {
  formatAbsoluteTimestamp,
  formatShortTimestamp,
} from "../model/relativeTime"
import type { WorkflowAction } from "../model/workflow"
import { PriorityBadge } from "./PriorityBadge"
import { StatusBadge } from "./StatusBadge"

interface TicketMetadataPanelProps {
  ticket: TicketDetail
  actions: readonly WorkflowAction[]
  pendingStatus: TicketStatus | null
  onTransition: (toStatus: TicketStatus) => void
}

export function TicketMetadataPanel({
  ticket,
  actions,
  pendingStatus,
  onTransition,
}: TicketMetadataPanelProps) {
  return (
    <aside
      aria-label="Ticket metadata"
      className="border border-border bg-card"
    >
      {actions.length > 0 && (
        <TransitionActions
          actions={actions}
          pendingStatus={pendingStatus}
          onTransition={onTransition}
        />
      )}

      <dl className="divide-y divide-border">
        <MetadataRow label="Status">
          <StatusBadge status={ticket.status} />
        </MetadataRow>

        <MetadataRow label="Priority">
          <PriorityBadge priority={ticket.priority} />
        </MetadataRow>

        <MetadataRow label="Category">
          {categoryLabels[ticket.category]}
        </MetadataRow>

        <MetadataRow label="Reporter">{ticket.reporter.name}</MetadataRow>

        <MetadataRow label="Assignee">
          {ticket.assignee?.name ?? (
            <span className="text-muted-foreground">—</span>
          )}
        </MetadataRow>

        <MetadataRow label="Created">
          <time
            dateTime={ticket.created_at}
            title={formatAbsoluteTimestamp(ticket.created_at)}
            className="font-mono text-xs uppercase tabular-nums"
          >
            {formatShortTimestamp(ticket.created_at)}
          </time>
        </MetadataRow>

        <MetadataRow label="Updated">
          <time
            dateTime={ticket.updated_at}
            title={formatAbsoluteTimestamp(ticket.updated_at)}
            className="font-mono text-xs uppercase tabular-nums"
          >
            {formatShortTimestamp(ticket.updated_at)}
          </time>
        </MetadataRow>
      </dl>
    </aside>
  )
}

function TransitionActions({
  actions,
  pendingStatus,
  onTransition,
}: {
  actions: readonly WorkflowAction[]
  pendingStatus: TicketStatus | null
  onTransition: (toStatus: TicketStatus) => void
}) {
  const isPending = pendingStatus !== null

  return (
    <div className="space-y-2 border-b border-border p-4">
      {actions.map((action) => {
        const isCurrentPending = pendingStatus === action.toStatus
        const buttonLabel = isCurrentPending
          ? action.pendingLabel
          : action.variant === "primary"
            ? `${action.label} →`
            : action.label

        return (
          <Button
            key={action.toStatus}
            type="button"
            variant={action.variant === "primary" ? "default" : "outline"}
            disabled={isPending}
            onClick={() => {
              onTransition(action.toStatus)
            }}
            className="min-h-11 w-full sm:min-h-9"
          >
            {buttonLabel}
          </Button>
        )
      })}
    </div>
  )
}

function MetadataRow({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) {
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-3">
      <dt className="shrink-0 font-mono text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
        {label}
      </dt>
      <dd className="min-w-0 text-right text-sm text-foreground">{children}</dd>
    </div>
  )
}
