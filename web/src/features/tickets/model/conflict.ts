import { ApiError } from "@/shared/lib/api"

const VERSION_CONFLICT_PROBLEM = "/problems/version-conflict"
const TICKET_NOT_EDITABLE_PROBLEM = "/problems/ticket-not-editable"
const GENERIC_CONFLICT_MESSAGE =
  "Someone else changed this ticket. Showing the latest version."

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

  const body: unknown = error.body

  if (typeof body !== "object" || body === null || !("changed_by" in body)) {
    return null
  }

  const changedBy: unknown = body.changed_by

  if (
    typeof changedBy !== "object" ||
    changedBy === null ||
    !("name" in changedBy) ||
    typeof changedBy.name !== "string"
  ) {
    return null
  }

  const trimmed = changedBy.name.trim()

  return trimmed.length > 0 ? trimmed : null
}
