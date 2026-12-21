import { useState, type KeyboardEvent } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { Controller, useForm } from "react-hook-form"
import type { NewTicket } from "@/api/model"
import { describeProblem, extractFieldErrors } from "@/shared/lib/problem"
import { cn } from "@/shared/lib/utils"
import { Button } from "@/shared/ui/button"
import { Label } from "@/shared/ui/label"
import { Textarea } from "@/shared/ui/textarea"
import {
  DEFAULT_COMPOSER_VALUES,
  ticketComposerSchema,
  toNewTicket,
  type TicketComposerValues,
} from "../model/composer"
import {
  categoryLabels,
  priorityLabels,
  ticketCategories,
  ticketPriorities,
} from "../model/metadata"
import { CategoryLabel } from "./CategoryLabel"
import { ComposerSelect } from "./ComposerSelect"
import { PriorityOption } from "./PriorityOption"

interface TicketComposerProps {
  onSubmit: (ticket: NewTicket) => Promise<void>
}

type ComposerSelectField = "category" | "priority"

export function TicketComposer({ onSubmit }: TicketComposerProps) {
  const [serverError, setServerError] = useState<string | null>(null)

  const form = useForm<TicketComposerValues>({
    resolver: zodResolver(ticketComposerSchema),
    defaultValues: DEFAULT_COMPOSER_VALUES,
  })

  const textError = form.formState.errors.text?.message
  const isSubmitting = form.formState.isSubmitting
  const describedBy =
    textError !== undefined
      ? "composer-text-error composer-hint"
      : "composer-hint"

  async function submitComposer(values: TicketComposerValues) {
    setServerError(null)

    try {
      await onSubmit(toNewTicket(values.text, values.category, values.priority))
      resetComposer()
    } catch (error) {
      applySubmissionError(error)
    }
  }

  function resetComposer() {
    form.reset(DEFAULT_COMPOSER_VALUES)
  }

  function applySubmissionError(error: unknown) {
    const fieldErrors = extractFieldErrors(error)
    const mappedTextMessages: string[] = []
    let mappedCount = 0

    for (const fieldError of fieldErrors) {
      if (isTextFieldError(fieldError.field)) {
        mappedTextMessages.push(fieldError.message)
        mappedCount += 1
      } else if (isSelectFieldError(fieldError.field)) {
        form.setError(fieldError.field, {
          type: "server",
          message: fieldError.message,
        })
        mappedCount += 1
      }
    }

    if (mappedTextMessages.length > 0) {
      form.setError("text", {
        type: "server",
        message: mappedTextMessages.join(" "),
      })
    }

    if (mappedCount === 0 || mappedCount < fieldErrors.length) {
      setServerError(describeProblem(error))
    }
  }

  function handleTextareaKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (!isSubmitShortcut(event) || isSubmitting) {
      return
    }

    event.preventDefault()
    void form.handleSubmit(submitComposer)()
  }

  return (
    <form
      noValidate
      onSubmit={(event) => {
        void form.handleSubmit(submitComposer)(event)
      }}
      className="space-y-2.5"
    >
      <div
        className={cn(
          "grid border border-input bg-card transition-colors sm:grid-cols-[minmax(0,1fr)_15rem] has-[textarea:focus-visible]:ring-2 has-[textarea:focus-visible]:ring-ring has-[textarea:focus-visible]:ring-offset-2 has-[textarea:focus-visible]:ring-offset-background",
          textError !== undefined && "border-destructive",
        )}
      >
        <div>
          <Label htmlFor="composer-text" className="sr-only">
            What&apos;s wrong?
          </Label>

          <Controller
            control={form.control}
            name="text"
            render={({ field }) => (
              <Textarea
                id="composer-text"
                name={field.name}
                ref={field.ref}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                placeholder="What's wrong? Describe the problem in a sentence or two."
                aria-invalid={textError !== undefined}
                aria-describedby={describedBy}
                onKeyDown={handleTextareaKeyDown}
                className="h-full max-h-72 min-h-32 resize-none sm:min-h-44 border-0 bg-transparent px-4 py-4 text-base leading-relaxed focus-visible:ring-0 focus-visible:ring-offset-0 aria-invalid:ring-0 dark:bg-transparent"
              />
            )}
          />
        </div>

        <div className="flex flex-col border-t border-border bg-muted/20 sm:border-t-0 sm:border-l">
          <div className="divide-y divide-border border-b border-border">
            <ComposerSelect
              id="composer-category"
              label="Category"
              name="category"
              options={ticketCategories}
              labels={categoryLabels}
              control={form.control}
              renderOption={(category) => <CategoryLabel category={category} />}
            />

            <ComposerSelect
              id="composer-priority"
              label="Priority"
              name="priority"
              options={ticketPriorities}
              labels={priorityLabels}
              control={form.control}
              renderOption={(priority) => (
                <PriorityOption priority={priority} />
              )}
            />
          </div>

          <div className="mt-auto p-3">
            <Button
              type="submit"
              disabled={isSubmitting}
              className="min-h-11 w-full sm:min-h-9"
            >
              {isSubmitting ? "Sending..." : "Send →"}
            </Button>
          </div>
        </div>
      </div>

      <p id="composer-hint" className="font-mono text-xs text-muted-foreground">
        The first line becomes the title.
      </p>

      {textError !== undefined && (
        <p
          id="composer-text-error"
          role="alert"
          className="text-xs text-destructive"
        >
          {textError}
        </p>
      )}

      {serverError !== null && (
        <div
          role="alert"
          className="border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {serverError}
        </div>
      )}
    </form>
  )
}

function isTextFieldError(field: string): boolean {
  return field === "title" || field === "description"
}

function isSelectFieldError(field: string): field is ComposerSelectField {
  return field === "category" || field === "priority"
}

function isSubmitShortcut(event: KeyboardEvent<HTMLTextAreaElement>): boolean {
  return event.key === "Enter" && (event.ctrlKey || event.metaKey)
}
