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
}: ComposerSelectProps<TName, TOption>) {
  return (
    <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-2">
      <Label
        htmlFor={id}
        className="text-[11px] tracking-wider text-muted-foreground"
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
              className="h-11 w-full bg-background sm:h-9 sm:w-auto sm:min-w-28"
            >
              <SelectValue />
            </SelectTrigger>

            <SelectContent>
              {options.map((option) => (
                <SelectItem key={option} value={option}>
                  {labels[option]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      />
    </div>
  )
}
