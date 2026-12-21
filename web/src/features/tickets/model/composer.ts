import { z } from "zod"
import { Category, Priority, type NewTicket } from "@/api/model"
import {
  CreateTicketBody,
  createTicketBodyDescriptionMax,
  createTicketBodyTitleMax,
  createTicketBodyTitleMin,
} from "@/api/zod/tickets/tickets"

export interface TicketComposerValues {
  text: string
  category: Category
  priority: Priority
}

export const SHORT_TITLE_MESSAGE = "Describe the problem in a few more words"

export const DEFAULT_COMPOSER_VALUES: TicketComposerValues = {
  text: "",
  category: Category.OTHER,
  priority: Priority.MEDIUM,
}

export const ticketComposerSchema = z.object({
  text: z
    .string()
    .refine(
      (value) => deriveTicketTitle(value).length >= createTicketBodyTitleMin,
      { error: SHORT_TITLE_MESSAGE },
    )
    .refine((value) => value.trim().length <= createTicketBodyDescriptionMax, {
      error: `Keep the message under ${String(createTicketBodyDescriptionMax)} characters.`,
    }),
  category: CreateTicketBody.shape.category,
  priority: CreateTicketBody.shape.priority,
})

export function toNewTicket(
  text: string,
  category: Category,
  priority: Priority,
): NewTicket {
  return {
    title: deriveTicketTitle(text),
    description: text.trim(),
    category,
    priority,
  }
}

export function deriveTicketTitle(text: string): string {
  const firstLine = findFirstNonEmptyLine(text)

  if (firstLine === null) {
    return ""
  }

  return truncateAtWordBoundary(firstLine, createTicketBodyTitleMax)
}

function findFirstNonEmptyLine(text: string): string | null {
  for (const rawLine of text.split(/\r?\n/)) {
    const trimmed = rawLine.trim()

    if (trimmed.length > 0) {
      return trimmed
    }
  }

  return null
}

function truncateAtWordBoundary(line: string, maxLength: number): string {
  if (line.length <= maxLength) {
    return line
  }

  const candidate = line.slice(0, maxLength)

  if (startsWithWhitespace(line.slice(maxLength))) {
    return candidate.trimEnd()
  }

  const lastSpaceIndex = findLastWhitespaceIndex(candidate)

  if (lastSpaceIndex <= 0) {
    return candidate
  }

  const trimmed = candidate.slice(0, lastSpaceIndex).trimEnd()

  return trimmed.length >= createTicketBodyTitleMin
    ? trimmed
    : candidate.trimEnd()
}

function startsWithWhitespace(text: string): boolean {
  return /^\s/.test(text)
}

function findLastWhitespaceIndex(text: string): number {
  for (let index = text.length - 1; index >= 0; index -= 1) {
    if (/\s/.test(text.charAt(index))) {
      return index
    }
  }

  return -1
}
