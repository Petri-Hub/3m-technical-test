import {
  ChevronDown,
  ChevronsUp,
  ChevronUp,
  Equal,
  type LucideIcon,
} from "lucide-react"
import { Priority } from "@/api/model"
import { cn } from "@/shared/lib/utils"
import { priorityIconClasses } from "../model/metadata"

interface PriorityIconProps {
  priority: Priority
  className?: string
}

const PRIORITY_ICONS: Record<Priority, LucideIcon> = {
  [Priority.LOW]: ChevronDown,
  [Priority.MEDIUM]: Equal,
  [Priority.HIGH]: ChevronUp,
  [Priority.URGENT]: ChevronsUp,
}

export function PriorityIcon({ priority, className }: PriorityIconProps) {
  const Icon = PRIORITY_ICONS[priority]

  return (
    <Icon
      aria-hidden="true"
      strokeWidth={2.5}
      className={cn("shrink-0", priorityIconClasses[priority], className)}
    />
  )
}
