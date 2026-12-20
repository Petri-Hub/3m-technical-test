import { ApiError, type ProblemFieldError } from "./api"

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
  return error instanceof ApiError ? error.fieldErrors : []
}

function firstNonEmpty(...values: (string | undefined)[]): string | null {
  for (const value of values) {
    if (typeof value === "string" && value.trim().length > 0) {
      return value
    }
  }

  return null
}
