import type { FieldError } from "@/api/model"
import { ApiError } from "@/shared/lib/api"

export interface TicketProblem {
  message: string
  fieldErrors: FieldError[]
}

export function describeTicketError(
  error: unknown,
  fallbackMessage: string,
): TicketProblem {
  if (error instanceof ApiError) {
    const fieldErrors = extractFieldErrors(error.body)
    const message = error.detail ?? error.title

    return {
      message: message.length > 0 ? message : fallbackMessage,
      fieldErrors,
    }
  }

  if (error instanceof Error && error.message.length > 0) {
    return { message: error.message, fieldErrors: [] }
  }

  return { message: fallbackMessage, fieldErrors: [] }
}

function extractFieldErrors(body: unknown): FieldError[] {
  if (typeof body !== "object" || body === null || !("errors" in body)) {
    return []
  }

  const rawErrors = body.errors

  if (!Array.isArray(rawErrors)) {
    return []
  }

  return rawErrors.filter(isFieldError)
}

function isFieldError(value: unknown): value is FieldError {
  if (typeof value !== "object" || value === null) {
    return false
  }

  return (
    "field" in value &&
    typeof value.field === "string" &&
    "message" in value &&
    typeof value.message === "string"
  )
}
