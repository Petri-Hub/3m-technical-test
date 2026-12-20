import { z } from "zod"
import { ApiError } from "@/shared/lib/api"

const VERSION_CONFLICT_PROBLEM = "/problems/version-conflict"
const TICKET_NOT_EDITABLE_PROBLEM = "/problems/ticket-not-editable"
const GENERIC_CONFLICT_MESSAGE =
  "Someone else changed this ticket. Showing the latest version."

const conflictBodySchema = z.object({
  changed_by: z.object({
    name: z.string().trim().min(1),
  }),
})

export function isTicketConflict(error: unknown): boolean {
  if (!(error instanceof ApiError) || error.status !== 409) {
    return false
  }

  return (
    error.type === VERSION_CONFLICT_PROBLEM ||
    error.type === TICKET_NOT_EDITABLE_PROBLEM ||
    error.type === "about:blank"
  )
}

export function describeTicketConflict(error: unknown): string {
  const actorName = readConflictActorName(error)

  if (actorName !== null) {
    return `${actorName} changed this ticket first. Showing the latest version.`
  }

  return GENERIC_CONFLICT_MESSAGE
}

function readConflictActorName(error: unknown): string | null {
  if (!(error instanceof ApiError)) {
    return null
  }

  const result = conflictBodySchema.safeParse(error.body)

  return result.success ? result.data.changed_by.name : null
}
