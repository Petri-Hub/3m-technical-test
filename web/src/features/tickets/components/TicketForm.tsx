import { useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { Link } from "@tanstack/react-router"
import {
  Controller,
  useForm,
  useWatch,
  type FieldErrors,
  type Resolver,
} from "react-hook-form"
import { Category, Priority, type NewTicket } from "@/api/model"
import {
  CreateTicketBody,
  EditTicketBody,
  createTicketBodyDescriptionMax,
  createTicketBodyTitleMax,
  editTicketBodyDescriptionOneMax,
  editTicketBodyTitleOneMax,
} from "@/api/zod/tickets/tickets"
import { describeProblem, extractFieldErrors } from "@/shared/lib/problem"
import { cn } from "@/shared/lib/utils"
import { Button } from "@/shared/ui/button"
import { Input } from "@/shared/ui/input"
import { Label } from "@/shared/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/select"
import { Textarea } from "@/shared/ui/textarea"
import {
  categoryLabels,
  priorityLabels,
  ticketCategories,
  ticketPriorities,
} from "../model/metadata"

export type TicketFormValues = NewTicket

interface TicketFormProps {
  defaultValues?: TicketFormValues
  version?: number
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
  version,
  submitLabel = "Create ticket →",
  pendingLabel = "Creating...",
  onCancel,
  className,
  onSubmit,
}: TicketFormProps) {
  const [serverError, setServerError] = useState<string | null>(null)
  const isEditing = version !== undefined
  const titleMax = isEditing
    ? editTicketBodyTitleOneMax
    : createTicketBodyTitleMax
  const descriptionMax = isEditing
    ? editTicketBodyDescriptionOneMax
    : createTicketBodyDescriptionMax

  const {
    control,
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<TicketFormValues>({
    resolver: isEditing
      ? createEditFormResolver(version)
      : zodResolver(CreateTicketBody),
    defaultValues,
  })

  const titleValue = useWatch({ control, name: "title" })
  const descriptionValue = useWatch({ control, name: "description" })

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
        setError(fieldError.field, {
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
        void handleSubmit(submitTicket)(event)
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
            <CharacterCounter current={titleValue.length} maximum={titleMax} />
          </div>

          <Input
            id="ticket-title"
            type="text"
            placeholder="Brief summary of the issue"
            aria-invalid={errors.title !== undefined}
            aria-describedby={errors.title ? "ticket-title-error" : undefined}
            {...register("title")}
          />

          {errors.title?.message && (
            <p
              id="ticket-title-error"
              role="alert"
              className="text-xs text-destructive"
            >
              {errors.title.message}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="ticket-description">Description</Label>
            <CharacterCounter
              current={descriptionValue.length}
              maximum={descriptionMax}
            />
          </div>

          <Textarea
            id="ticket-description"
            rows={6}
            placeholder="Include what happened, where it occurs and any error details"
            aria-invalid={errors.description !== undefined}
            aria-describedby={
              errors.description ? "ticket-description-error" : undefined
            }
            {...register("description")}
          />

          {errors.description?.message && (
            <p
              id="ticket-description-error"
              role="alert"
              className="text-xs text-destructive"
            >
              {errors.description.message}
            </p>
          )}
        </div>

        <div className="grid gap-6 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="ticket-category">Category</Label>

            <Controller
              control={control}
              name="category"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger
                    id="ticket-category"
                    aria-invalid={errors.category !== undefined}
                    aria-describedby={
                      errors.category ? "ticket-category-error" : undefined
                    }
                  >
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>

                  <SelectContent>
                    {ticketCategories.map((category) => (
                      <SelectItem key={category} value={category}>
                        {categoryLabels[category]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />

            {errors.category?.message && (
              <p
                id="ticket-category-error"
                role="alert"
                className="text-xs text-destructive"
              >
                {errors.category.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="ticket-priority">Priority</Label>

            <Controller
              control={control}
              name="priority"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger
                    id="ticket-priority"
                    aria-invalid={errors.priority !== undefined}
                    aria-describedby={
                      errors.priority ? "ticket-priority-error" : undefined
                    }
                  >
                    <SelectValue placeholder="Select priority" />
                  </SelectTrigger>

                  <SelectContent>
                    {ticketPriorities.map((priority) => (
                      <SelectItem key={priority} value={priority}>
                        {priorityLabels[priority]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />

            {errors.priority?.message && (
              <p
                id="ticket-priority-error"
                role="alert"
                className="text-xs text-destructive"
              >
                {errors.priority.message}
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-col-reverse gap-3 border-t border-border px-6 py-4 sm:flex-row sm:items-center sm:justify-end">
        {onCancel !== undefined ? (
          <Button
            type="button"
            variant="outline"
            disabled={isSubmitting}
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
          disabled={isSubmitting}
          className="min-h-11 sm:min-h-9"
        >
          {isSubmitting ? pendingLabel : submitLabel}
        </Button>
      </div>
    </form>
  )
}

function CharacterCounter({
  current,
  maximum,
}: {
  current: number
  maximum: number
}) {
  const overLimit = current > maximum

  return (
    <span
      className={cn(
        "font-mono text-[11px] tracking-wider tabular-nums",
        overLimit ? "text-destructive" : "text-muted-foreground",
      )}
    >
      {current} / {maximum}
    </span>
  )
}

function createEditFormResolver(version: number): Resolver<TicketFormValues> {
  return (values) => {
    const parsed = EditTicketBody.safeParse({
      title: values.title,
      description: values.description,
      category: values.category,
      priority: values.priority,
      version,
    })

    if (parsed.success) {
      return { values, errors: {} }
    }

    return {
      values: {},
      errors: toFieldErrors(parsed.error.issues),
    }
  }
}

function toFieldErrors(
  issues: readonly { path: readonly PropertyKey[]; message: string }[],
): FieldErrors<TicketFormValues> {
  const fieldErrors: FieldErrors<TicketFormValues> = {}

  for (const issue of issues) {
    const fieldName = issue.path[0]

    if (typeof fieldName === "string" && isTicketFormField(fieldName)) {
      fieldErrors[fieldName] ??= {
        type: "validation",
        message: issue.message,
      }
    }
  }

  return fieldErrors
}

function isTicketFormField(field: string): field is TicketFormField {
  return (
    field === "title" ||
    field === "description" ||
    field === "category" ||
    field === "priority"
  )
}
