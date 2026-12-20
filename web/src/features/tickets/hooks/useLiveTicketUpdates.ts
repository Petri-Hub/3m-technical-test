import { useQueryClient } from "@tanstack/react-query"
import { z } from "zod"
import {
  getGetTicketQueryKey,
  getListTicketsQueryKey,
  getStreamTicketEventsUrl,
} from "@/api/endpoints/tickets/tickets"
import { useServerEvents } from "@/shared/hooks/useServerEvents"

const TICKET_EVENT_NAMES = ["ticket.created", "ticket.updated"] as const

const ticketChangePayload = z.object({
  ticket_id: z.number().int().min(1),
  version: z.number().int().min(1),
})

type TicketChange = z.infer<typeof ticketChangePayload>

export function useLiveTicketUpdates() {
  const queryClient = useQueryClient()

  useServerEvents(getStreamTicketEventsUrl(), TICKET_EVENT_NAMES, (rawData) => {
    const change = parseTicketChange(rawData)
    if (change === null) {
      return
    }

    void queryClient.invalidateQueries({ queryKey: getListTicketsQueryKey() })
    void queryClient.invalidateQueries({
      queryKey: getGetTicketQueryKey(change.ticket_id),
    })
  })
}

function parseTicketChange(rawData: string): TicketChange | null {
  let parsed: unknown
  try {
    parsed = JSON.parse(rawData)
  } catch {
    return null
  }

  const result = ticketChangePayload.safeParse(parsed)

  return result.success ? result.data : null
}
