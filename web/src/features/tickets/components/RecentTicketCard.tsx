import { Link } from "@tanstack/react-router"
import type { TicketSummary } from "@/api/model"
import { cn } from "@/shared/lib/utils"
import { statusGlowClasses } from "../model/metadata"
import {
  formatAbsoluteTimestamp,
  formatRelativeTime,
} from "../model/relativeTime"
import { CategoryLabel } from "./CategoryLabel"
import { PriorityBadge } from "./PriorityBadge"
import { StatusBadge } from "./StatusBadge"

interface RecentTicketCardProps {
  ticket: TicketSummary
}

export function RecentTicketCard({ ticket }: RecentTicketCardProps) {
  return (
    <Link
      to="/tickets/$ticketId"
      params={{ ticketId: String(ticket.id) }}
      className={cn(
        "focus-ring group block min-h-11 border border-border bg-card px-4 py-3.5 transition-colors hover:border-foreground/30 hover:bg-muted/50",
        statusGlowClasses[ticket.status],
      )}
    >
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
        <div className="min-w-0 space-y-1">
          <p className="break-words text-sm font-medium text-foreground group-hover:underline">
            {ticket.title}
          </p>

          <div className="flex items-center gap-2 font-mono text-xs text-muted-foreground tabular-nums">
            <span>#{ticket.id}</span>
            <span aria-hidden="true">·</span>
            <time
              dateTime={ticket.updated_at}
              title={formatAbsoluteTimestamp(ticket.updated_at)}
            >
              {formatRelativeTime(ticket.updated_at)}
            </time>
            <span aria-hidden="true">·</span>
            <CategoryLabel category={ticket.category} />
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
          <StatusBadge status={ticket.status} />
          <PriorityBadge priority={ticket.priority} />
        </div>
      </div>
    </Link>
  )
}
