import { describe, expect, it } from "vitest"
import { ApiError } from "./api"
import { describeProblem, extractFieldErrors } from "./problem"

describe("Problem Details helpers", () => {
  it("prefers the detail message on an ApiError and falls back to title", () => {
    const withDetail = new ApiError(401, {
      type: "/problems/unauthenticated",
      title: "Authentication required",
      detail: "Invalid email or password.",
    })
    const titleOnly = new ApiError(409, {
      type: "/problems/email-taken",
      title: "Email already registered",
    })

    expect(describeProblem(withDetail)).toBe("Invalid email or password.")
    expect(describeProblem(titleOnly)).toBe("Email already registered")
  })

  it("extracts field errors from validation Problem Details", () => {
    const validationError = new ApiError(422, {
      type: "/problems/validation-error",
      title: "Validation failed",
      errors: [
        { field: "email", message: "Enter a valid email address." },
        { field: "password", message: "Must be at least 12 characters." },
      ],
    })

    expect(extractFieldErrors(validationError)).toEqual([
      { field: "email", message: "Enter a valid email address." },
      { field: "password", message: "Must be at least 12 characters." },
    ])
  })

  it("keeps the title when the field error list is malformed", () => {
    const malformed = new ApiError(422, {
      type: "/problems/validation-error",
      title: "Validation failed",
      errors: [{ field: "email" }],
    })

    expect(describeProblem(malformed)).toBe("Validation failed")
    expect(extractFieldErrors(malformed)).toEqual([])
  })

  it("returns an empty list and fallback text for non-problem errors", () => {
    expect(describeProblem(new Error("Network down"))).toBe("Network down")
    expect(describeProblem(null)).toBe(
      "Something went wrong. Please try again.",
    )
    expect(extractFieldErrors(new Error("Network down"))).toEqual([])
  })
})
