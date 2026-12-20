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
}: TicketSelectFieldProps<TName, TOption>) {
  const errorId = `${id}-error`

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>

      <Controller
        control={control}
        name={name}
        render={({ field }) => (
          <Select value={field.value} onValueChange={field.onChange}>
            <SelectTrigger
              id={id}
              aria-invalid={errorMessage !== undefined}
              aria-describedby={errorMessage ? errorId : undefined}
            >
              <SelectValue placeholder={placeholder} />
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

      {errorMessage && (
        <p id={errorId} role="alert" className="text-xs text-destructive">
          {errorMessage}
        </p>
      )}
    </div>
  )
}
