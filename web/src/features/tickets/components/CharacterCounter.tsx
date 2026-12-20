import { cn } from "@/shared/lib/utils"

export function CharacterCounter({
  current,
  maximum,
}: {
  current: number
  maximum: number
}) {
  const overLimit = current > maximum

  return (
    <span
      className={cn(
        "font-mono text-[11px] tracking-wider tabular-nums",
        overLimit ? "text-destructive" : "text-muted-foreground",
      )}
    >
      {current} / {maximum}
    </span>
  )
}
