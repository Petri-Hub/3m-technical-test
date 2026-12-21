import { useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm, useWatch } from "react-hook-form"
import {
  CreateTicketBody,
  createTicketBodyDescriptionMax,
  createTicketBodyTitleMax,
} from "@/api/zod/tickets/tickets"
import { describeProblem, extractFieldErrors } from "@/shared/lib/problem"
import { cn } from "@/shared/lib/utils"
import { Button } from "@/shared/ui/button"
import { Input } from "@/shared/ui/input"
import { Label } from "@/shared/ui/label"
import { Textarea } from "@/shared/ui/textarea"
import { CharacterCounter } from "./CharacterCounter"

export interface TicketEditValues {
  title: string
  description: string
}

interface TicketEditFormProps {
  defaultValues: TicketEditValues
  className?: string
  onCancel: () => void
  onSubmit: (values: TicketEditValues) => Promise<void>
}

type TicketEditField = keyof TicketEditValues

const ticketEditSchema = CreateTicketBody.pick({
  title: true,
  description: true,
})

export function TicketEditForm({
  defaultValues,
  className,
  onCancel,
  onSubmit,
}: TicketEditFormProps) {
  const [serverError, setServerError] = useState<string | null>(null)

  const form = useForm<TicketEditValues>({
    resolver: zodResolver(ticketEditSchema),
    defaultValues,
  })

  const titleValue = useWatch({ control: form.control, name: "title" })
  const descriptionValue = useWatch({
    control: form.control,
    name: "description",
  })

  async function submitEdit(values: TicketEditValues) {
    setServerError(null)

    try {
      await onSubmit(values)
    } catch (error) {
      applySubmissionError(error)
    }
  }

  function applySubmissionError(error: unknown) {
    for (const fieldError of extractFieldErrors(error)) {
      if (isTicketEditField(fieldError.field)) {
        form.setError(fieldError.field, {
          type: "server",
          message: fieldError.message,
        })
      }
    }

    setServerError(describeProblem(error))
  }

  return (
    <form
      noValidate
      onSubmit={(event) => {
        void form.handleSubmit(submitEdit)(event)
      }}
      className={cn("border border-border bg-card", className)}
    >
      <div className="space-y-6 p-6">
        {serverError !== null && (
          <div
            role="alert"
            className="border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
          >
            {serverError}
          </div>
        )}

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="ticket-title">Title</Label>
            <CharacterCounter
              current={titleValue.length}
              maximum={createTicketBodyTitleMax}
            />
          </div>

          <Input
            id="ticket-title"
            type="text"
            aria-invalid={form.formState.errors.title !== undefined}
            aria-describedby={
              form.formState.errors.title ? "ticket-title-error" : undefined
            }
            {...form.register("title")}
          />

          {form.formState.errors.title?.message && (
            <p
              id="ticket-title-error"
              role="alert"
              className="text-xs text-destructive"
            >
              {form.formState.errors.title.message}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="ticket-description">Description</Label>
            <CharacterCounter
              current={descriptionValue.length}
              maximum={createTicketBodyDescriptionMax}
            />
          </div>

          <Textarea
            id="ticket-description"
            rows={6}
            aria-invalid={form.formState.errors.description !== undefined}
            aria-describedby={
              form.formState.errors.description
                ? "ticket-description-error"
                : undefined
            }
            {...form.register("description")}
          />

          {form.formState.errors.description?.message && (
            <p
              id="ticket-description-error"
              role="alert"
              className="text-xs text-destructive"
            >
              {form.formState.errors.description.message}
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-col-reverse gap-3 border-t border-border px-6 py-4 sm:flex-row sm:items-center sm:justify-end">
        <Button
          type="button"
          variant="outline"
          disabled={form.formState.isSubmitting}
          onClick={onCancel}
          className="min-h-11 sm:min-h-9"
        >
          Cancel
        </Button>

        <Button
          type="submit"
          disabled={form.formState.isSubmitting}
          className="min-h-11 sm:min-h-9"
        >
          {form.formState.isSubmitting ? "Saving..." : "Save changes →"}
        </Button>
      </div>
    </form>
  )
}

function isTicketEditField(field: string): field is TicketEditField {
  return field === "title" || field === "description"
}
