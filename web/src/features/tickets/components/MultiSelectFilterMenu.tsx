import { ChevronDownIcon } from "lucide-react"
import { cn } from "@/shared/lib/utils"
import { Button } from "@/shared/ui/button"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/shared/ui/dropdown-menu"
import { toggleFilterValue } from "../model/search"

const MENU_TRIGGER_CLASS = "h-8 gap-1.5 border-border bg-card px-2.5"
const MENU_ICON_CLASS = "size-3.5 text-muted-foreground"

export function MultiSelectFilterMenu<T extends string>({
  label,
  options,
  labels,
  selected,
  onChange,
}: {
  label: string
  options: readonly T[]
  labels: Record<T, string>
  selected: readonly T[]
  onChange: (next: T[]) => void
}) {
  const hasSelection = selected.length > 0

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label={label}
          className={cn(
            MENU_TRIGGER_CLASS,
            hasSelection && "border-foreground/40 text-foreground",
          )}
        >
          <span>{label}</span>
          {hasSelection && (
            <span className="bg-muted px-1 py-0.5 text-[10px] leading-none text-foreground tabular-nums">
              {selected.length}
            </span>
          )}
          <ChevronDownIcon aria-hidden="true" className={MENU_ICON_CLASS} />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-44">
        {options.map((option) => (
          <DropdownMenuCheckboxItem
            key={option}
            checked={selected.includes(option)}
            onSelect={(event) => {
              event.preventDefault()
            }}
            onCheckedChange={() => {
              onChange(toggleFilterValue(selected, option))
            }}
          >
            {labels[option]}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
