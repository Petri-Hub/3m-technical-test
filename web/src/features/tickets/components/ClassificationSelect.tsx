import type { ReactNode } from "react"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/select"

interface ClassificationSelectProps<TOption extends string> {
  label: string
  value: TOption
  options: readonly TOption[]
  labels: Record<TOption, string>
  disabled: boolean
  onChange: (nextValue: TOption) => void
  renderOption?: (option: TOption) => ReactNode
}

export function ClassificationSelect<TOption extends string>({
  label,
  value,
  options,
  labels,
  disabled,
  onChange,
  renderOption,
}: ClassificationSelectProps<TOption>) {
  function handleValueChange(rawValue: string) {
    const matched = findMatchingOption(options, rawValue)
    if (matched === undefined || matched === value) {
      return
    }

    onChange(matched)
  }

  return (
    <Select value={value} disabled={disabled} onValueChange={handleValueChange}>
      <SelectTrigger
        aria-label={label}
        className="h-11 min-h-11 w-36 sm:h-8 sm:min-h-8"
      >
        <SelectValue />
      </SelectTrigger>

      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option} value={option}>
            {renderOption?.(option) ?? labels[option]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

function findMatchingOption<TOption extends string>(
  options: readonly TOption[],
  rawValue: string,
): TOption | undefined {
  return options.find((option) => option === rawValue)
}
