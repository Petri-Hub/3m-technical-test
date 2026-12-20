import { getRouteApi } from "@tanstack/react-router"
import { BackToTicketsLink } from "../components/BackToTicketsLink"
import { TicketDetailView } from "../components/TicketDetailView"
import { TicketNotFound } from "../components/TicketNotFound"

const ticketDetailRoute = getRouteApi("/tickets/$ticketId")
const POSITIVE_INTEGER_PATTERN = /^[1-9]\d*$/

export function TicketDetailPage() {
  const { ticketId: rawTicketId } = ticketDetailRoute.useParams()
  const ticketId = parseTicketId(rawTicketId)

  return (
    <section className="space-y-6">
      <BackToTicketsLink />

      {ticketId === null ? (
        <TicketNotFound />
      ) : (
        <TicketDetailView key={ticketId} ticketId={ticketId} />
      )}
    </section>
  )
}

function parseTicketId(raw: string): number | null {
  if (!POSITIVE_INTEGER_PATTERN.test(raw)) {
    return null
  }

  const parsed = Number(raw)

  return Number.isSafeInteger(parsed) ? parsed : null
}
