import { Check, Square } from "lucide-react"
import { cn } from "@/shared/lib/utils"

interface PasswordRequirementItemProps {
  readonly label: string
  readonly met: boolean
}

export function PasswordRequirementItem({
  label,
  met,
}: PasswordRequirementItemProps) {
  const Icon = met ? Check : Square

  return (
    <li
      data-met={met}
      className={cn(
        "flex items-center gap-2 transition-colors",
        met ? "text-foreground" : "text-muted-foreground",
      )}
    >
      <Icon className="size-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
      <span className="sr-only">{met ? " — met" : " — not met"}</span>
    </li>
  )
}
