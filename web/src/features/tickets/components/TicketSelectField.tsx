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
import type { TicketFormValues } from "./TicketForm"

interface TicketSelectFieldProps<
  TName extends "category" | "priority",
  TOption extends TicketFormValues[TName],
> {
  id: string
  label: string
  name: TName
  placeholder: string
  options: readonly TOption[]
  labels: Record<TOption, string>
  control: Control<TicketFormValues>
  errorMessage?: string
  renderOption?: (option: TOption) => ReactNode
}

export function TicketSelectField<
  TName extends "category" | "priority",
  TOption extends TicketFormValues[TName],
>({
  id,
  label,
  name,
  placeholder,
  options,
  labels,
  control,
  errorMessage,
  renderOption,
}: TicketSelectFieldProps<TName, TOption>) {
  const errorId = `${id}-error`

  return (
    <div className="space-y-2 px-4 py-3">
      <div className="flex items-center justify-between gap-4">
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
                aria-invalid={errorMessage !== undefined}
                aria-describedby={errorMessage ? errorId : undefined}
              >
                <SelectValue placeholder={placeholder} />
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

      {errorMessage && (
        <p id={errorId} role="alert" className="text-xs text-destructive">
          {errorMessage}
        </p>
      )}
    </div>
  )
}
