import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { Priority } from "@/api/model"
import { PriorityBadge } from "./PriorityBadge"

describe("PriorityBadge", () => {
  it.each([
    [Priority.LOW, "Low", "bg-neutral-50"],
    [Priority.MEDIUM, "Medium", "bg-neutral-100"],
    [Priority.HIGH, "High", "bg-orange-50"],
    [Priority.URGENT, "Urgent", "bg-red-50"],
  ])(
    "renders the plain-word label and tint for %s",
    (priority, expectedLabel, expectedClass) => {
      render(<PriorityBadge priority={priority} />)

      const badge = screen.getByText(expectedLabel)
      expect(badge).toBeInTheDocument()
      expect(badge).toHaveClass("rounded-none", "font-mono", "uppercase")
      expect(badge).toHaveClass(expectedClass)
    },
  )
})
