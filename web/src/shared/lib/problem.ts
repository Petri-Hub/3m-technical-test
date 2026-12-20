import { isApiError, type ProblemFieldError } from "./api"

const FALLBACK_PROBLEM_MESSAGE = "Something went wrong. Please try again."

export function describeProblem(error: unknown): string {
  if (isApiError(error)) {
    return firstNonBlank(error.detail, error.title) ?? FALLBACK_PROBLEM_MESSAGE
  }

  if (isErrorWithMessage(error)) {
    return error.message
  }

  return FALLBACK_PROBLEM_MESSAGE
}

export function extractFieldErrors(
  error: unknown,
): readonly ProblemFieldError[] {
  return isApiError(error) ? error.fieldErrors : []
}

function isErrorWithMessage(error: unknown): error is Error {
  return error instanceof Error && isNonBlank(error.message)
}

function firstNonBlank(...values: (string | undefined)[]): string | null {
  return values.find(isNonBlank) ?? null
}

function isNonBlank(value: string | undefined): value is string {
  return value !== undefined && value.trim().length > 0
}
