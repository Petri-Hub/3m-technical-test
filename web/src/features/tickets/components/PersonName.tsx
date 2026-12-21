import { firstNameOf } from "@/shared/lib/names"

interface PersonNameProps {
  name: string
}

export function PersonName({ name }: PersonNameProps) {
  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      <span
        aria-hidden="true"
        className="flex size-6 shrink-0 items-center justify-center rounded-full border border-border bg-muted font-mono text-[11px] font-medium text-foreground uppercase"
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
