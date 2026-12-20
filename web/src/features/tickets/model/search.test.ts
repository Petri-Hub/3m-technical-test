import { describe, expect, it } from "vitest"
import {
  Category,
  Priority,
  SortOrder,
  TicketSort,
  TicketStatus,
} from "@/api/model"
import {
  ticketListSearchDefaults,
  ticketListSearchSchema,
  toListTicketsParams,
} from "./search"

describe("ticketListSearchSchema", () => {
  it("fills in defaults when search params are empty", () => {
    const parsed = ticketListSearchSchema.parse({})

    expect(parsed).toEqual(ticketListSearchDefaults)
  })

  it("normalizes single values and deduplicates arrays for filter params", () => {
    const parsed = ticketListSearchSchema.parse({
      status: TicketStatus.OPEN,
      category: [Category.IT, Category.HR, Category.IT],
      priority: [Priority.URGENT],
      sort: TicketSort.priority,
      order: SortOrder.asc,
      page: 3,
      page_size: 50,
    })

    expect(parsed).toEqual({
      status: [TicketStatus.OPEN],
      category: [Category.IT, Category.HR],
      priority: [Priority.URGENT],
      sort: TicketSort.priority,
      order: SortOrder.asc,
      page: 3,
      page_size: 50,
    })
  })

  it("falls back to safe defaults for invalid values and out-of-range bounds", () => {
    const parsed = ticketListSearchSchema.parse({
      status: ["UNKNOWN"],
      sort: "alphabetical",
      order: "sideways",
      page: 0,
      page_size: 500,
    })

    expect(parsed).toEqual(ticketListSearchDefaults)
  })

  it("omits empty filter arrays when building API query parameters", () => {
    const params = toListTicketsParams({
      ...ticketListSearchDefaults,
      status: [TicketStatus.OPEN, TicketStatus.IN_PROGRESS],
      page: 2,
    })

    expect(params).toEqual({
      status: [TicketStatus.OPEN, TicketStatus.IN_PROGRESS],
      category: undefined,
      priority: undefined,
      sort: TicketSort.created,
      order: SortOrder.desc,
      page: 2,
      page_size: 25,
    })
  })
})
