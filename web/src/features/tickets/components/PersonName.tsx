import { firstNameOf } from "@/shared/lib/names"
import { cn } from "@/shared/lib/utils"
import { avatarColorFor } from "../model/avatar"

interface PersonNameProps {
  name: string
}

export function PersonName({ name }: PersonNameProps) {
  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      <span
        aria-hidden="true"
        className={cn(
          "flex size-6 shrink-0 items-center justify-center rounded-full border font-mono text-[11px] font-medium uppercase",
          avatarColorFor(name),
        )}
      >
        {initialOf(name)}
      </span>
      <span className="truncate">{name}</span>
    </span>
  )
}

function initialOf(name: string): string {
  return firstNameOf(name).charAt(0)
}
