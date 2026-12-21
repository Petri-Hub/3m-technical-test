import { z } from "zod"
import { TicketStatus } from "@/api/model"

export type HomeStatusFilter = TicketStatus | typeof ALL_STATUSES

export type HomeSearch = z.infer<typeof homeSearchSchema>

export const ALL_STATUSES = "ALL"

export const homeStatusFilters: readonly HomeStatusFilter[] = [
  TicketStatus.OPEN,
  TicketStatus.IN_PROGRESS,
  TicketStatus.RESOLVED,
  TicketStatus.CLOSED,
  ALL_STATUSES,
]

export const homeSearchSchema = z.object({
  status: z
    .union([z.enum(TicketStatus), z.literal(ALL_STATUSES)])
    .optional()
    .catch(undefined)
    .transform((status) => status ?? TicketStatus.OPEN),
})

export const homeSearchDefaults: HomeSearch = { status: TicketStatus.OPEN }

export function toStatusParam(
  filter: HomeStatusFilter,
): TicketStatus[] | undefined {
  return filter === ALL_STATUSES ? undefined : [filter]
}
