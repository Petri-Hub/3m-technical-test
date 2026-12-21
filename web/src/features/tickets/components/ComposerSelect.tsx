import type { ReactNode } from "react"
import { Controller, type Control } from "react-hook-form"
import { Label } from "@/shared/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/select"
import type { TicketComposerValues } from "../model/composer"

interface ComposerSelectProps<
  TName extends "category" | "priority",
  TOption extends TicketComposerValues[TName],
> {
  id: string
  label: string
  name: TName
  options: readonly TOption[]
  labels: Record<TOption, string>
  control: Control<TicketComposerValues>
  renderOption?: (option: TOption) => ReactNode
}

export function ComposerSelect<
  TName extends "category" | "priority",
  TOption extends TicketComposerValues[TName],
>({
  id,
  label,
  name,
  options,
  labels,
  control,
  renderOption,
}: ComposerSelectProps<TName, TOption>) {
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-3">
      <Label
        htmlFor={id}
        className="shrink-0 font-mono text-[11px] font-medium tracking-wider text-muted-foreground uppercase"
      >
        {label}
      </Label>

      <Controller
        control={control}
        name={name}
        render={({ field }) => (
          <Select value={field.value} onValueChange={field.onChange}>
            <SelectTrigger
              id={id}
              className="h-11 min-h-11 w-32 bg-background sm:h-8 sm:min-h-8"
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
        )}
      />
    </div>
  )
}
