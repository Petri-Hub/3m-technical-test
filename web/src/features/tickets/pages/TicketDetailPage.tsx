import { getRouteApi } from "@tanstack/react-router"
import { useGetCurrentUser } from "@/api/endpoints/auth/auth"
import { BackLink } from "../components/BackLink"
import { TicketDetailView } from "../components/TicketDetailView"
import { TicketNotFound } from "../components/TicketNotFound"
import { backLinkFor } from "../model/backLink"

const ticketDetailRoute = getRouteApi("/tickets/$ticketId")
const POSITIVE_INTEGER_PATTERN = /^[1-9]\d*$/

export function TicketDetailPage() {
  const params = ticketDetailRoute.useParams()
  const ticketId = parseTicketId(params.ticketId)
  const currentUserQuery = useGetCurrentUser({ query: { retry: false } })

  return (
    <section className="space-y-6">
      <BackLink target={backLinkFor(currentUserQuery.data?.role)} />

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
