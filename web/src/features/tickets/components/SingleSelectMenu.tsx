import type { ReactNode } from "react"
import { Button } from "@/shared/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/shared/ui/dropdown-menu"

const MENU_TRIGGER_CLASS = "h-8 gap-1.5 border-border bg-card px-2.5"

export function SingleSelectMenu<T extends string>({
  ariaLabel,
  options,
  labels,
  value,
  leading,
  trailing,
  onChange,
}: {
  ariaLabel: string
  options: readonly T[]
  labels: Record<T, string>
  value: T
  leading?: ReactNode
  trailing?: ReactNode
  onChange: (next: T) => void
}) {
  function handleValueChange(next: string) {
    const matched = options.find((option) => option === next)
    if (matched !== undefined) {
      onChange(matched)
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label={ariaLabel}
          className={MENU_TRIGGER_CLASS}
        >
          {leading}
          <span>{labels[value]}</span>
          {trailing}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-40">
        <DropdownMenuRadioGroup value={value} onValueChange={handleValueChange}>
          {options.map((option) => (
            <DropdownMenuRadioItem key={option} value={option}>
              {labels[option]}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
