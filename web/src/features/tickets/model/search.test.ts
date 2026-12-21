import { describe, expect, it } from "vitest"
import {
  Category,
  Priority,
  SortOrder,
  TicketSort,
  TicketStatus,
} from "@/api/model"
import {
  clearFilters,
  countActiveFilters,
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
      search: "  VPN drops  ",
      sort: TicketSort.priority,
      order: SortOrder.asc,
      page: 3,
      page_size: 50,
    })

    expect(parsed).toEqual({
      status: [TicketStatus.OPEN],
      category: [Category.IT, Category.HR],
      priority: [Priority.URGENT],
      search: "VPN drops",
      sort: TicketSort.priority,
      order: SortOrder.asc,
      page: 3,
      page_size: 50,
    })
  })

  it("trims search text, accepts numeric search values and drops blank or oversized text", () => {
    expect(
      ticketListSearchSchema.parse({ search: "   " }).search,
    ).toBeUndefined()
    expect(ticketListSearchSchema.parse({ search: 1042 }).search).toBe("1042")
    expect(ticketListSearchSchema.parse({ search: "#1042" }).search).toBe(
      "#1042",
    )
    expect(
      ticketListSearchSchema.parse({ search: "a".repeat(100) }).search,
    ).toBe("a".repeat(100))
    expect(
      ticketListSearchSchema.parse({ search: "a".repeat(101) }).search,
    ).toBeUndefined()
    expect(
      ticketListSearchSchema.parse({ search: ["a", "b"] }).search,
    ).toBeUndefined()
  })

  it("falls back to safe defaults for invalid values and out-of-range bounds", () => {
    const parsed = ticketListSearchSchema.parse({
      status: ["UNKNOWN"],
      search: "x".repeat(101),
      sort: "alphabetical",
      order: "sideways",
      page: 0,
      page_size: 500,
    })

    expect(parsed).toEqual(ticketListSearchDefaults)
  })

  it("omits empty filter arrays and passes search when building API query parameters", () => {
    const params = toListTicketsParams({
      ...ticketListSearchDefaults,
      status: [TicketStatus.OPEN, TicketStatus.IN_PROGRESS],
      search: "vpn",
      page: 2,
    })

    expect(params).toEqual({
      status: [TicketStatus.OPEN, TicketStatus.IN_PROGRESS],
      category: undefined,
      priority: undefined,
      search: "vpn",
      sort: TicketSort.created,
      order: SortOrder.desc,
      page: 2,
      page_size: 25,
    })
  })

  it("counts search as an active filter and clears it with clearFilters", () => {
    const active = {
      ...ticketListSearchDefaults,
      status: [TicketStatus.OPEN],
      search: "vpn",
      page: 3,
    }

    expect(countActiveFilters(active)).toBe(2)
    expect(countActiveFilters(ticketListSearchDefaults)).toBe(0)

    const cleared = clearFilters(active)
    expect(cleared.status).toEqual([])
    expect(cleared.search).toBeUndefined()
    expect(cleared.page).toBe(1)
    expect(countActiveFilters(cleared)).toBe(0)
  })
})
