import { describe, expect, it } from "vitest"
import { TicketStatus } from "@/api/model"
import { ALL_STATUSES, homeSearchSchema, toStatusParam } from "./homeSearch"

describe("home search", () => {
  it("shows open tickets by default and recovers from unknown values", () => {
    expect(homeSearchSchema.parse({})).toEqual({ status: TicketStatus.OPEN })
    expect(homeSearchSchema.parse({ status: "NOPE" })).toEqual({
      status: TicketStatus.OPEN,
    })
    expect(homeSearchSchema.parse({ status: ALL_STATUSES })).toEqual({
      status: ALL_STATUSES,
    })
  })

  it("turns the filter into the list's status parameter", () => {
    expect(toStatusParam(TicketStatus.RESOLVED)).toEqual([
      TicketStatus.RESOLVED,
    ])
    expect(toStatusParam(ALL_STATUSES)).toBeUndefined()
  })
})
