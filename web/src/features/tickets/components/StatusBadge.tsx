import type { TicketStatus } from "@/api/model"
import { cn } from "@/shared/lib/utils"
import { statusBadgeClasses, statusLabels } from "../model/metadata"

interface StatusBadgeProps {
  status: TicketStatus
  className?: string
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  return (
    <span
      data-slot="status-badge"
      className={cn(
        "inline-flex items-center rounded-none border px-1.5 py-1 font-mono text-[11px] leading-none font-medium tracking-wider whitespace-nowrap uppercase",
        statusBadgeClasses[status],
        className,
      )}
    >
      {statusLabels[status]}
    </span>
  )
}
