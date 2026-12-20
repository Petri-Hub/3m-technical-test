import { Button } from "@/shared/ui/button"

interface MobileSingleSelectGroupProps<T extends string> {
  label: string
  options: readonly T[]
  labels: Record<T, string>
  selected: T
  onSelect: (option: T) => void
}

export function MobileSingleSelectGroup<T extends string>({
  label,
  options,
  labels,
  selected,
  onSelect,
}: MobileSingleSelectGroupProps<T>) {
  return (
    <div className="space-y-3 py-4">
      <p className="font-mono text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
        {label}
      </p>
      <div className="grid grid-cols-2 gap-2">
        {options.map((option) => (
          <Button
            key={option}
            type="button"
            variant={selected === option ? "default" : "outline"}
            className="min-h-11"
            onClick={() => {
              onSelect(option)
            }}
          >
            {labels[option]}
          </Button>
        ))}
      </div>
    </div>
  )
}
