import { firstNameOf } from "@/shared/lib/names"
import { cn } from "@/shared/lib/utils"
import { avatarColorFor } from "../model/avatar"

interface PersonNameProps {
  name: string
  size?: "regular" | "small"
}

const NAME_GAP: Record<NonNullable<PersonNameProps["size"]>, string> = {
  regular: "gap-2",
  small: "gap-1.5",
}

const AVATAR_SIZE: Record<NonNullable<PersonNameProps["size"]>, string> = {
  regular: "size-6 text-[11px]",
  small: "size-4 text-[9px]",
}

export function PersonName({ name, size = "regular" }: PersonNameProps) {
  return (
    <span className={cn("inline-flex min-w-0 items-center", NAME_GAP[size])}>
      <span
        aria-hidden="true"
        className={cn(
          "flex shrink-0 items-center justify-center rounded-full border font-mono font-medium uppercase",
          AVATAR_SIZE[size],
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
