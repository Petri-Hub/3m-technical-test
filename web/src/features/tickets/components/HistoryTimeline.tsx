import { TicketEventType, type TicketEventView } from "@/api/model"
import { cn } from "@/shared/lib/utils"
import { statusLabels, statusMarkerClasses } from "../model/metadata"
import {
  formatAbsoluteTimestamp,
  formatDuration,
  formatShortTimestamp,
} from "../model/relativeTime"

interface HistoryTimelineProps {
  history: readonly TicketEventView[]
}

interface TimelineEntry {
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

function TimelineRow({
  entry,
  isLast,
}: {
  entry: TimelineEntry
  isLast: boolean
}) {
  const { event, summary, durationInPreviousStatus, previousStatusLabel } =
    entry

  return (
    <li className="relative flex gap-4">
      <div className="flex w-2 shrink-0 flex-col items-center">
        <span
          aria-hidden="true"
          className={cn(
            "mt-1.5 size-2 shrink-0 rounded-none",
            statusMarkerClasses[event.to_status],
          )}
        />

        {!isLast && (
          <span aria-hidden="true" className="mt-1.5 w-px flex-1 bg-border" />
        )}
      </div>

      <div className={cn("min-w-0 flex-1", isLast ? "pb-0" : "pb-6")}>
        <p className="text-sm font-medium text-foreground">{summary}</p>

        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[11px] tracking-wider text-muted-foreground">
          <span className="text-foreground/80">{event.actor.name}</span>

          <span aria-hidden="true">·</span>

          <time
            dateTime={event.occurred_at}
            title={formatAbsoluteTimestamp(event.occurred_at)}
            className="uppercase tabular-nums"
          >
            {formatShortTimestamp(event.occurred_at)}
          </time>

          {durationInPreviousStatus !== null && (
            <>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {previousStatusLabel !== null
                  ? `${durationInPreviousStatus} in ${previousStatusLabel}`
                  : durationInPreviousStatus}
              </span>
            </>
          )}
        </div>
      </div>
    </li>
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
    return "Created"
  }

  if (event.type === TicketEventType.EDITED) {
    return "Edited"
  }

  const targetLabel = statusLabels[event.to_status]

  if (event.from_status != null) {
    return `Moved from ${statusLabels[event.from_status]} to ${targetLabel}`
  }

  return `Moved to ${targetLabel}`
}
