import type { Priority } from "@/api/model"
import { priorityLabels } from "../model/metadata"
import { PriorityIcon } from "./PriorityIcon"

interface PriorityOptionProps {
  priority: Priority
}

export function PriorityOption({ priority }: PriorityOptionProps) {
  return (
    <span className="flex items-center gap-2">
      <PriorityIcon priority={priority} className="size-4" />
      {priorityLabels[priority]}
    </span>
  )
}
