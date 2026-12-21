import { describe, expect, it } from "vitest"
import {
  Category,
  Priority,
  Role,
  TicketStatus,
  type TicketDetail,
  type UserProfile,
} from "@/api/model"
import {
  canEditTicket,
  canReclassifyTicket,
  getAllowedTransitions,
  needsConfirmation,
} from "./workflow"

const supportUser: UserProfile = {
  id: 7,
  name: "Jo Silva",
  email: "jo@example.com",
  role: Role.SUPPORT,
}

const reporterUser: UserProfile = {
  id: 4,
  name: "Ana Lima",
  email: "ana@example.com",
  role: Role.EMPLOYEE,
}

const otherEmployee: UserProfile = {
  id: 5,
  name: "Bruno Costa",
  email: "bruno@example.com",
  role: Role.EMPLOYEE,
}

describe("ticket workflow rules", () => {
  it("returns the allowed status actions for support users at each status", () => {
    expect(
      getAllowedTransitions(TicketStatus.OPEN, supportUser).map((a) => [
        a.toStatus,
        a.label,
      ]),
    ).toEqual([[TicketStatus.IN_PROGRESS, "Claim"]])

    expect(
      getAllowedTransitions(TicketStatus.IN_PROGRESS, supportUser).map((a) => [
        a.toStatus,
        a.label,
      ]),
    ).toEqual([[TicketStatus.RESOLVED, "Resolve"]])

    expect(
      getAllowedTransitions(TicketStatus.RESOLVED, supportUser).map((a) => [
        a.toStatus,
        a.label,
      ]),
    ).toEqual([
      [TicketStatus.CLOSED, "Close"],
      [TicketStatus.IN_PROGRESS, "Reopen"],
    ])

    expect(getAllowedTransitions(TicketStatus.CLOSED, supportUser)).toEqual([])
  })

  it("returns no status actions for employees or signed-out callers", () => {
    for (const status of Object.values(TicketStatus)) {
      expect(getAllowedTransitions(status, reporterUser)).toEqual([])
      expect(getAllowedTransitions(status, null)).toEqual([])
    }
  })

  it("allows only the reporter to edit while the ticket is open", () => {
    const openTicket = makeTicketDetail({ status: TicketStatus.OPEN })
    const claimedTicket = makeTicketDetail({ status: TicketStatus.IN_PROGRESS })

    expect(canEditTicket(openTicket, reporterUser)).toBe(true)
    expect(canEditTicket(openTicket, otherEmployee)).toBe(false)
    expect(canEditTicket(openTicket, supportUser)).toBe(false)
    expect(canEditTicket(claimedTicket, reporterUser)).toBe(false)
    expect(canEditTicket(openTicket, null)).toBe(false)
  })

  it("allows only support agents to reclassify non-closed tickets", () => {
    const openTicket = makeTicketDetail({ status: TicketStatus.OPEN })
    const inProgressTicket = makeTicketDetail({
      status: TicketStatus.IN_PROGRESS,
    })
    const resolvedTicket = makeTicketDetail({ status: TicketStatus.RESOLVED })
    const closedTicket = makeTicketDetail({ status: TicketStatus.CLOSED })

    expect(canReclassifyTicket(openTicket, supportUser)).toBe(true)
    expect(canReclassifyTicket(inProgressTicket, supportUser)).toBe(true)
    expect(canReclassifyTicket(resolvedTicket, supportUser)).toBe(true)
    expect(canReclassifyTicket(closedTicket, supportUser)).toBe(false)

    expect(canReclassifyTicket(openTicket, reporterUser)).toBe(false)
    expect(canReclassifyTicket(openTicket, otherEmployee)).toBe(false)
    expect(canReclassifyTicket(openTicket, null)).toBe(false)
  })
})

function makeTicketDetail(overrides: Partial<TicketDetail> = {}): TicketDetail {
  return {
    id: 1042,
    title: "VPN drops every ten minutes",
    description: "Disconnects repeatedly on office Wi-Fi.",
    category: Category.IT,
    priority: Priority.HIGH,
    status: TicketStatus.OPEN,
    reporter: { id: 4, name: "Ana Lima" },
    assignee: null,
    version: 1,
    created_at: "2026-12-18T14:20:00Z",
    updated_at: "2026-12-18T14:20:00Z",
    history: [],
    ...overrides,
  }
}

describe("needsConfirmation", () => {
  it("asks before closing, which can't be undone, and nothing else", () => {
    expect(needsConfirmation(TicketStatus.CLOSED)).toBe(true)
    expect(needsConfirmation(TicketStatus.RESOLVED)).toBe(false)
    expect(needsConfirmation(TicketStatus.IN_PROGRESS)).toBe(false)
  })
})
