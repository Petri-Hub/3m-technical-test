import { Button } from "@/shared/ui/button"

interface MobileFilterGroupProps<T extends string> {
  label: string
  options: readonly T[]
  labels: Record<T, string>
  selected: readonly T[]
  onToggle: (option: T) => void
}

export function MobileFilterGroup<T extends string>({
  label,
  options,
  labels,
  selected,
  onToggle,
}: MobileFilterGroupProps<T>) {
  return (
    <div className="space-y-3 py-4">
      <p className="font-mono text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
        {label}
      </p>
      <div className="grid grid-cols-2 gap-2">
        {options.map((option) => {
          const isSelected = selected.includes(option)

          return (
            <Button
              key={option}
              type="button"
              variant={isSelected ? "default" : "outline"}
              aria-pressed={isSelected}
              className="min-h-11"
              onClick={() => {
                onToggle(option)
              }}
            >
              {labels[option]}
            </Button>
          )
        })}
      </div>
    </div>
  )
}
