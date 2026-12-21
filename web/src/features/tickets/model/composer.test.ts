import { describe, expect, it } from "vitest"
import { Category, Priority } from "@/api/model"
import {
  createTicketBodyDescriptionMax,
  createTicketBodyTitleMax,
} from "@/api/zod/tickets/tickets"
import {
  SHORT_TITLE_MESSAGE,
  deriveTicketTitle,
  ticketComposerSchema,
  toNewTicket,
} from "./composer"

describe("deriveTicketTitle", () => {
  it("uses the first non-empty line trimmed as the title", () => {
    const text =
      "\n\n   VPN drops every ten minutes   \nHappens on office Wi-Fi."

    expect(deriveTicketTitle(text)).toBe("VPN drops every ten minutes")
  })

  it("handles Windows line endings when finding the first non-empty line", () => {
    const text = "\r\n  Projector in 3B blinks amber  \r\nNo image on screen."

    expect(deriveTicketTitle(text)).toBe("Projector in 3B blinks amber")
  })

  it("returns an empty string when the text is blank", () => {
    expect(deriveTicketTitle("   \n\t  \n")).toBe("")
  })

  it("cuts a long first line at a word boundary within the generated max length", () => {
    const words = Array.from(
      { length: 25 },
      (_, index) => `word${String(index + 1)}`,
    )
    const longLine = words.join(" ")

    expect(longLine.length).toBeGreaterThan(createTicketBodyTitleMax)

    const title = deriveTicketTitle(longLine)

    expect(title.length).toBeLessThanOrEqual(createTicketBodyTitleMax)
    expect(longLine.startsWith(`${title} `)).toBe(true)
  })

  it("keeps the full word when the character right after the max limit is whitespace", () => {
    const prefix = "a".repeat(createTicketBodyTitleMax)
    const line = `${prefix} trailing words`

    expect(deriveTicketTitle(line)).toBe(prefix)
  })

  it("hard-cuts a single unbroken token longer than the max length", () => {
    const unbroken = "x".repeat(createTicketBodyTitleMax + 25)

    expect(deriveTicketTitle(unbroken)).toHaveLength(createTicketBodyTitleMax)
  })

  it("falls back to the max-length slice when cutting before a long token would be too short", () => {
    const line = `A ${"x".repeat(createTicketBodyTitleMax + 10)}`

    expect(deriveTicketTitle(line)).toHaveLength(createTicketBodyTitleMax)
  })
})

describe("toNewTicket", () => {
  it("builds a NewTicket payload with derived title and full text as description", () => {
    const text = "Badge reader at main door fails\nRed light flashes twice."

    expect(toNewTicket(text, Category.FACILITIES, Priority.HIGH)).toEqual({
      title: "Badge reader at main door fails",
      description: text,
      category: Category.FACILITIES,
      priority: Priority.HIGH,
    })
  })
})

describe("ticketComposerSchema", () => {
  it("rejects text whose derived title is shorter than the minimum length", () => {
    const result = ticketComposerSchema.safeParse({
      text: "Hi",
      category: Category.OTHER,
      priority: Priority.MEDIUM,
    })

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe(SHORT_TITLE_MESSAGE)
    }
  })

  it("rejects multiline text when the first non-empty line is too short", () => {
    const result = ticketComposerSchema.safeParse({
      text: "\nHi\nThe second line is much longer than three characters.",
      category: Category.OTHER,
      priority: Priority.MEDIUM,
    })

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe(SHORT_TITLE_MESSAGE)
    }
  })

  it("rejects text longer than the generated maximum description length", () => {
    const result = ticketComposerSchema.safeParse({
      text: "a".repeat(createTicketBodyDescriptionMax + 1),
      category: Category.OTHER,
      priority: Priority.MEDIUM,
    })

    expect(result.success).toBe(false)
  })

  it("accepts a valid composer submission", () => {
    const result = ticketComposerSchema.safeParse({
      text: "Printer on floor 2 is out of toner",
      category: Category.IT,
      priority: Priority.LOW,
    })

    expect(result.success).toBe(true)
  })
})
