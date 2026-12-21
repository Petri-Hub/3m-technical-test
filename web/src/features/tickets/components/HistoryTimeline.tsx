import { TicketEventType, type TicketEventView } from "@/api/model"
import {
  eventTypeLabels,
  formatReclassifiedEvent,
  statusLabels,
} from "../model/metadata"
import { formatDuration } from "../model/relativeTime"
import { TimelineRow } from "./TimelineRow"

interface HistoryTimelineProps {
  history: readonly TicketEventView[]
}

export interface TimelineEntry {
  readonly event: TicketEventView
  readonly summary: string
  readonly durationInPreviousStatus: string | null
  readonly previousStatusLabel: string | null
}

export function HistoryTimeline({ history }: HistoryTimelineProps) {
  const entries = buildTimelineEntries(history)
  const countLabel =
    entries.length === 1 ? "1 event" : `${String(entries.length)} events`

  return (
    <section
      aria-labelledby="ticket-history-heading"
      className="border border-border bg-card"
    >
      <div className="flex items-center justify-between gap-4 border-b border-border px-6 py-3.5">
        <h2
          id="ticket-history-heading"
          className="font-mono text-xs font-medium tracking-wider text-muted-foreground uppercase"
        >
          History
        </h2>

        <span className="font-mono text-[11px] tracking-wider text-muted-foreground uppercase tabular-nums">
          {countLabel}
        </span>
      </div>

      {entries.length === 0 ? (
        <p className="px-6 py-6 text-sm text-muted-foreground">
          No history entries yet.
        </p>
      ) : (
        <ol className="px-6 py-5">
          {entries.map((entry, index) => (
            <TimelineRow
              key={entry.event.id}
              entry={entry}
              isLast={index === entries.length - 1}
            />
          ))}
        </ol>
      )}
    </section>
  )
}

function buildTimelineEntries(
  history: readonly TicketEventView[],
): TimelineEntry[] {
  const entries: TimelineEntry[] = []
  let statusEnteredAt: string | null = null

  for (const event of history) {
    const durationInPreviousStatus =
      event.type === TicketEventType.STATUS_CHANGED && statusEnteredAt !== null
        ? formatDuration(statusEnteredAt, event.occurred_at)
        : null

    const previousStatusLabel =
      event.type === TicketEventType.STATUS_CHANGED && event.from_status != null
        ? statusLabels[event.from_status]
        : null

    entries.push({
      event,
      summary: describeEvent(event),
      durationInPreviousStatus,
      previousStatusLabel,
    })

    if (
      event.type === TicketEventType.CREATED ||
      event.type === TicketEventType.STATUS_CHANGED
    ) {
      statusEnteredAt = event.occurred_at
    }
  }

  return entries
}

function describeEvent(event: TicketEventView): string {
  if (event.type === TicketEventType.CREATED) {
    return eventTypeLabels[TicketEventType.CREATED]
  }

  if (event.type === TicketEventType.EDITED) {
    return eventTypeLabels[TicketEventType.EDITED]
  }

  if (event.type === TicketEventType.RECLASSIFIED) {
    return formatReclassifiedEvent(event.category, event.priority)
  }

  const targetLabel = statusLabels[event.to_status]

  if (event.from_status != null) {
    return `Moved from ${statusLabels[event.from_status]} to ${targetLabel}`
  }

  return `Moved to ${targetLabel}`
}
