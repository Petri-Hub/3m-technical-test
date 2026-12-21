import type { Priority } from "@/api/model"
import { cn } from "@/shared/lib/utils"
import { priorityBadgeClasses, priorityLabels } from "../model/metadata"
import { PriorityIcon } from "./PriorityIcon"

interface PriorityBadgeProps {
  priority: Priority
  className?: string
}

export function PriorityBadge({ priority, className }: PriorityBadgeProps) {
  return (
    <span
      data-slot="priority-badge"
      className={cn(
        "inline-flex items-center gap-1 rounded-none border px-1.5 py-1 font-mono text-[11px] leading-none font-medium tracking-wider whitespace-nowrap uppercase",
        priorityBadgeClasses[priority],
        className,
      )}
    >
      <PriorityIcon priority={priority} className="size-3" />
      {priorityLabels[priority]}
    </span>
  )
}
