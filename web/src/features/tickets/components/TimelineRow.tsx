import { cn } from "@/shared/lib/utils"
import { statusMarkerClasses } from "../model/metadata"
import {
  formatAbsoluteTimestamp,
  formatShortTimestamp,
} from "../model/relativeTime"
import type { TimelineEntry } from "./HistoryTimeline"
import { PersonName } from "./PersonName"

export function TimelineRow({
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
          <span className="text-foreground/80">
            <PersonName name={event.actor.name} size="small" />
          </span>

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
