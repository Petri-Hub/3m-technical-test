import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { TicketStatus } from "@/api/model"
import { StatusBadge } from "./StatusBadge"

describe("StatusBadge", () => {
  it.each([
    [TicketStatus.OPEN, "Open", "bg-blue-50"],
    [TicketStatus.IN_PROGRESS, "In progress", "bg-amber-50"],
    [TicketStatus.RESOLVED, "Resolved", "bg-green-50"],
    [TicketStatus.CLOSED, "Closed", "bg-neutral-50"],
  ])(
    "renders the plain-word label and tint for %s",
    (status, expectedLabel, expectedClass) => {
      render(<StatusBadge status={status} />)

      const badge = screen.getByText(expectedLabel)
      expect(badge).toBeInTheDocument()
      expect(badge).toHaveClass("rounded-none", "font-mono", "uppercase")
      expect(badge).toHaveClass(expectedClass)
    },
  )
})
