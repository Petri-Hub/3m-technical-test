import type {
  Category,
  Priority,
  TicketDetail,
  TicketStatus,
} from "@/api/model"
import {
  categoryLabels,
  priorityLabels,
  ticketCategories,
  ticketPriorities,
} from "../model/metadata"
import {
  formatAbsoluteTimestamp,
  formatShortTimestamp,
} from "../model/relativeTime"
import type { WorkflowAction } from "../model/workflow"
import { CategoryLabel } from "./CategoryLabel"
import { ClassificationSelect } from "./ClassificationSelect"
import { MetadataRow } from "./MetadataRow"
import { PersonName } from "./PersonName"
import { PriorityBadge } from "./PriorityBadge"
import { PriorityOption } from "./PriorityOption"
import { StatusBadge } from "./StatusBadge"
import { TransitionActions } from "./TransitionActions"

interface TicketMetadataPanelProps {
  ticket: TicketDetail
  actions: readonly WorkflowAction[]
  pendingStatus: TicketStatus | null
  canReclassify: boolean
  isReclassifying: boolean
  onTransition: (toStatus: TicketStatus) => void
  onChangeCategory: (category: Category) => void
  onChangePriority: (priority: Priority) => void
}

export function TicketMetadataPanel({
  ticket,
  actions,
  pendingStatus,
  canReclassify,
  isReclassifying,
  onTransition,
  onChangeCategory,
  onChangePriority,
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
          {canReclassify ? (
            <ClassificationSelect
              label="Priority"
              value={ticket.priority}
              options={ticketPriorities}
              labels={priorityLabels}
              disabled={isReclassifying}
              onChange={onChangePriority}
              renderOption={(priority) => (
                <PriorityOption priority={priority} />
              )}
            />
          ) : (
            <PriorityBadge priority={ticket.priority} />
          )}
        </MetadataRow>

        <MetadataRow label="Category">
          {canReclassify ? (
            <ClassificationSelect
              label="Category"
              value={ticket.category}
              options={ticketCategories}
              labels={categoryLabels}
              disabled={isReclassifying}
              onChange={onChangeCategory}
              renderOption={(category) => <CategoryLabel category={category} />}
            />
          ) : (
            <CategoryLabel category={ticket.category} />
          )}
        </MetadataRow>

        <MetadataRow label="Reporter">
          <PersonName name={ticket.reporter.name} />
        </MetadataRow>

        <MetadataRow label="Assignee">
          {ticket.assignee ? (
            <PersonName name={ticket.assignee.name} />
          ) : (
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
