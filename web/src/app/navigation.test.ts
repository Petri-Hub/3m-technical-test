import { describe, expect, it } from "vitest"
import { Role } from "@/api/model"
import { navigationItemsFor } from "./navigation"

describe("navigationItemsFor", () => {
  it("shows the ticket queue to support agents only", () => {
    expect(navigationItemsFor(Role.SUPPORT).map((item) => item.label)).toEqual([
      "Tickets",
    ])
    expect(navigationItemsFor(Role.EMPLOYEE)).toEqual([])
    expect(navigationItemsFor(undefined)).toEqual([])
  })
})
