import { useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { Link } from "@tanstack/react-router"
import { useForm, useWatch } from "react-hook-form"
import { Category, Priority, type NewTicket } from "@/api/model"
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
import {
  categoryLabels,
  priorityLabels,
  ticketCategories,
  ticketPriorities,
} from "../model/metadata"
import { CharacterCounter } from "./CharacterCounter"
import { CategoryLabel } from "./CategoryLabel"
import { PriorityOption } from "./PriorityOption"
import { TicketSelectField } from "./TicketSelectField"

export type TicketFormValues = NewTicket

interface TicketFormProps {
  defaultValues?: TicketFormValues
  includeClassification?: boolean
  submitLabel?: string
  pendingLabel?: string
  onCancel?: () => void
  className?: string
  onSubmit: (values: TicketFormValues) => Promise<void>
}

type TicketFormField = keyof TicketFormValues

const EMPTY_TICKET_DEFAULTS: TicketFormValues = {
  title: "",
  description: "",
  category: Category.IT,
  priority: Priority.MEDIUM,
}

export function TicketForm({
  defaultValues = EMPTY_TICKET_DEFAULTS,
  submitLabel = "Create ticket →",
  pendingLabel = "Creating...",
  includeClassification = true,
  onCancel,
  className,
  onSubmit,
}: TicketFormProps) {
  const [serverError, setServerError] = useState<string | null>(null)

  const form = useForm<TicketFormValues>({
    resolver: zodResolver(CreateTicketBody),
    defaultValues,
  })

  const titleValue = useWatch({ control: form.control, name: "title" })
  const descriptionValue = useWatch({
    control: form.control,
    name: "description",
  })

  async function submitTicket(values: TicketFormValues) {
    setServerError(null)

    try {
      await onSubmit(values)
    } catch (error) {
      applySubmissionError(error)
    }
  }

  function applySubmissionError(error: unknown) {
    for (const fieldError of extractFieldErrors(error)) {
      if (isTicketFormField(fieldError.field)) {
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
        void form.handleSubmit(submitTicket)(event)
      }}
      className={cn("border border-border bg-card", className)}
    >
      <div
        className={cn(
          includeClassification && "grid sm:grid-cols-[minmax(0,1fr)_15rem]",
        )}
      >
        <div className="min-w-0 space-y-6 p-6">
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
              placeholder="Brief summary of the issue"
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
              placeholder="Include what happened, where it occurs and any error details"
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

        {includeClassification && (
          <div className="border-t border-border bg-muted/20 sm:border-t-0 sm:border-l">
            <div className="divide-y divide-border border-b border-border">
              <TicketSelectField
                id="ticket-category"
                label="Category"
                name="category"
                placeholder="Select category"
                options={ticketCategories}
                labels={categoryLabels}
                renderOption={(category) => (
                  <CategoryLabel category={category} />
                )}
                control={form.control}
                errorMessage={form.formState.errors.category?.message}
              />

              <TicketSelectField
                id="ticket-priority"
                label="Priority"
                name="priority"
                placeholder="Select priority"
                options={ticketPriorities}
                labels={priorityLabels}
                renderOption={(priority) => (
                  <PriorityOption priority={priority} />
                )}
                control={form.control}
                errorMessage={form.formState.errors.priority?.message}
              />
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-col-reverse gap-3 border-t border-border px-6 py-4 sm:flex-row sm:items-center sm:justify-end">
        {onCancel !== undefined ? (
          <Button
            type="button"
            variant="outline"
            disabled={form.formState.isSubmitting}
            onClick={onCancel}
            className="min-h-11 sm:min-h-9"
          >
            Cancel
          </Button>
        ) : (
          <Button
            type="button"
            variant="outline"
            asChild
            className="min-h-11 sm:min-h-9"
          >
            <Link to="/tickets">Cancel</Link>
          </Button>
        )}

        <Button
          type="submit"
          disabled={form.formState.isSubmitting}
          className="min-h-11 sm:min-h-9"
        >
          {form.formState.isSubmitting ? pendingLabel : submitLabel}
        </Button>
      </div>
    </form>
  )
}

function isTicketFormField(field: string): field is TicketFormField {
  return (
    field === "title" ||
    field === "description" ||
    field === "category" ||
    field === "priority"
  )
}
