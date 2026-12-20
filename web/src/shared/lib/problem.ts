import { ApiError } from "./api"

export interface ProblemFieldError {
  readonly field: string
  readonly message: string
}

const FALLBACK_PROBLEM_MESSAGE = "Something went wrong. Please try again."

export function describeProblem(error: unknown): string {
  if (error instanceof ApiError) {
    return firstNonEmpty(error.detail, error.title) ?? FALLBACK_PROBLEM_MESSAGE
  }

  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message
  }

  return FALLBACK_PROBLEM_MESSAGE
}

export function extractFieldErrors(
  error: unknown,
): readonly ProblemFieldError[] {
  if (!(error instanceof ApiError)) {
    return []
  }

  const body: unknown = error.body

  if (
    typeof body !== "object" ||
    body === null ||
    !("errors" in body) ||
    !Array.isArray(body.errors)
  ) {
    return []
  }

  return body.errors.filter(isProblemFieldError)
}

function firstNonEmpty(...values: (string | undefined)[]): string | null {
  for (const value of values) {
    if (typeof value === "string" && value.trim().length > 0) {
      return value
    }
  }

  return null
}

function isProblemFieldError(item: unknown): item is ProblemFieldError {
  return (
    typeof item === "object" &&
    item !== null &&
    "field" in item &&
    typeof item.field === "string" &&
    "message" in item &&
    typeof item.message === "string"
  )
}
