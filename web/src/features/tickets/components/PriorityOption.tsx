import type { Priority } from "@/api/model"
import { cn } from "@/shared/lib/utils"
import { priorityLabels, priorityMarkerClasses } from "../model/metadata"

interface PriorityOptionProps {
  priority: Priority
}

export function PriorityOption({ priority }: PriorityOptionProps) {
  return (
    <span className="flex items-center gap-2">
      <span
        aria-hidden="true"
        className={cn("size-2 shrink-0", priorityMarkerClasses[priority])}
      />
      {priorityLabels[priority]}
    </span>
  )
}
