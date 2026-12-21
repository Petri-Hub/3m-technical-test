import {
  ChevronDown,
  ChevronsUp,
  ChevronUp,
  Equal,
  type LucideIcon,
} from "lucide-react"
import { Priority } from "@/api/model"
import { cn } from "@/shared/lib/utils"
import { priorityIconClasses, priorityLabels } from "../model/metadata"

interface PriorityOptionProps {
  priority: Priority
}

const PRIORITY_ICONS: Record<Priority, LucideIcon> = {
  [Priority.LOW]: ChevronDown,
  [Priority.MEDIUM]: Equal,
  [Priority.HIGH]: ChevronUp,
  [Priority.URGENT]: ChevronsUp,
}

export function PriorityOption({ priority }: PriorityOptionProps) {
  const Icon = PRIORITY_ICONS[priority]

  return (
    <span className="flex items-center gap-2">
      <Icon
        aria-hidden="true"
        strokeWidth={2.5}
        className={cn("size-4 shrink-0", priorityIconClasses[priority])}
      />
      {priorityLabels[priority]}
    </span>
  )
}
