import { RouterProvider, createMemoryHistory } from "@tanstack/react-router"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { HttpResponse, http } from "msw"
import { beforeAll, describe, expect, it } from "vitest"
import { getGetCurrentUserMockHandler } from "@/api/endpoints/auth/auth.msw"
import {
  getClassifyTicketMockHandler,
  getEditTicketMockHandler,
  getGetTicketMockHandler,
  getTransitionTicketMockHandler,
} from "@/api/endpoints/tickets/tickets.msw"
import {
  Category,
  Priority,
  Role,
  TicketEventType,
  TicketStatus,
  type TicketClassification,
  type TicketDetail,
  type TicketEdit,
  type TransitionRequest,
  type UserProfile,
} from "@/api/model"
import { AppProviders, createQueryClient } from "@/app/providers"
import { createAppRouter } from "@/app/router"
import { mockApi } from "@/test/mock-api"

const supportAgent: UserProfile = {
  id: 7,
  name: "Jo Silva",
  email: "jo@example.com",
  role: Role.SUPPORT,
}

const reporterEmployee: UserProfile = {
  id: 4,
  name: "Ana Lima",
  email: "ana@example.com",
  role: Role.EMPLOYEE,
}

const otherEmployee: UserProfile = {
  id: 9,
  name: "Carlos Dias",
  email: "carlos@example.com",
  role: Role.EMPLOYEE,
}

beforeAll(() => {
  if (!("hasPointerCapture" in Element.prototype)) {
    Object.defineProperty(Element.prototype, "hasPointerCapture", {
      value: () => false,
    })
  }

  if (!("setPointerCapture" in Element.prototype)) {
    Object.defineProperty(Element.prototype, "setPointerCapture", {
      value: () => undefined,
    })
  }

  if (!("releasePointerCapture" in Element.prototype)) {
    Object.defineProperty(Element.prototype, "releasePointerCapture", {
      value: () => undefined,
    })
  }

  if (!("scrollIntoView" in Element.prototype)) {
    Object.defineProperty(Element.prototype, "scrollIntoView", {
      value: () => undefined,
    })
  }
})

describe("TicketDetailPage", () => {
  it("renders the ticket details, metadata rows and history timeline with status durations", async () => {
    const ticket = makeTicketDetail({
      id: 1042,
      title: "VPN drops every ten minutes",
      description: "Disconnects on office Wi-Fi.\n<b>Not HTML</b>",
      status: TicketStatus.IN_PROGRESS,
      priority: Priority.HIGH,
      category: Category.IT,
      reporter: { id: 4, name: "Ana Lima" },
      assignee: { id: 7, name: "Jo Silva" },
      version: 4,
      created_at: "2026-12-18T14:20:00Z",
      updated_at: "2026-12-18T18:10:00Z",
      history: [
        {
          id: 1,
          type: TicketEventType.CREATED,
          from_status: null,
          to_status: TicketStatus.OPEN,
          actor: { id: 4, name: "Ana Lima" },
          occurred_at: "2026-12-18T14:20:00Z",
        },
        {
          id: 2,
          type: TicketEventType.EDITED,
          from_status: TicketStatus.OPEN,
          to_status: TicketStatus.OPEN,
          actor: { id: 4, name: "Ana Lima" },
          occurred_at: "2026-12-18T14:35:00Z",
        },
        {
          id: 3,
          type: TicketEventType.STATUS_CHANGED,
          from_status: TicketStatus.OPEN,
          to_status: TicketStatus.IN_PROGRESS,
          actor: { id: 7, name: "Jo Silva" },
          occurred_at: "2026-12-18T15:05:00Z",
        },
        {
          id: 4,
          type: TicketEventType.STATUS_CHANGED,
          from_status: TicketStatus.IN_PROGRESS,
          to_status: TicketStatus.RESOLVED,
          actor: { id: 7, name: "Jo Silva" },
          occurred_at: "2026-12-18T17:20:00Z",
        },
        {
          id: 5,
          type: TicketEventType.STATUS_CHANGED,
          from_status: TicketStatus.RESOLVED,
          to_status: TicketStatus.IN_PROGRESS,
          actor: { id: 8, name: "Marta Rocha" },
          occurred_at: "2026-12-18T18:10:00Z",
        },
      ],
    })

    mockApi.use(
      getGetCurrentUserMockHandler(supportAgent),
      getGetTicketMockHandler(ticket),
    )

    renderTicketDetailApp("/tickets/1042")

    expect(
      await screen.findByRole("heading", {
        name: "VPN drops every ten minutes",
      }),
    ).toBeInTheDocument()
    expect(screen.getByText("Ticket #1042")).toBeInTheDocument()
    expect(screen.getByText(/<b>Not HTML<\/b>/)).toBeInTheDocument()

    const metadata = screen.getByRole("complementary", {
      name: "Ticket metadata",
    })
    expect(within(metadata).getByText("In progress")).toBeInTheDocument()
    expect(within(metadata).getByText("High")).toBeInTheDocument()
    expect(within(metadata).getByText("IT")).toBeInTheDocument()
    expect(within(metadata).getByText("Ana Lima")).toBeInTheDocument()
    expect(within(metadata).getByText("Jo Silva")).toBeInTheDocument()

    const historySection = screen.getByRole("region", { name: "History" })
    expect(within(historySection).getByText("5 events")).toBeInTheDocument()
    expect(within(historySection).getByText("Created")).toBeInTheDocument()
    expect(within(historySection).getByText("Edited")).toBeInTheDocument()
    expect(
      within(historySection).getByText("Moved from Open to In progress"),
    ).toBeInTheDocument()
    expect(within(historySection).getByText("45m in Open")).toBeInTheDocument()
    expect(
      within(historySection).getByText("Moved from In progress to Resolved"),
    ).toBeInTheDocument()
    expect(
      within(historySection).getByText("2h 15m in In progress"),
    ).toBeInTheDocument()
    expect(
      within(historySection).getByText("Moved from Resolved to In progress"),
    ).toBeInTheDocument()
    expect(
      within(historySection).getByText("50m in Resolved"),
    ).toBeInTheDocument()
  })

  it("shows allowed status actions only for support users and hides them from employees", async () => {
    const resolvedTicket = makeTicketDetail({
      status: TicketStatus.RESOLVED,
      assignee: { id: 7, name: "Jo Silva" },
    })

    mockApi.use(
      getGetCurrentUserMockHandler(supportAgent),
      getGetTicketMockHandler(resolvedTicket),
    )

    const { unmount } = renderTicketDetailApp("/tickets/1042")

    expect(
      await screen.findByRole("button", { name: /Close/ }),
    ).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Reopen" })).toBeInTheDocument()

    unmount()

    mockApi.use(
      getGetCurrentUserMockHandler(reporterEmployee),
      getGetTicketMockHandler(resolvedTicket),
    )

    renderTicketDetailApp("/tickets/1042")

    await screen.findByRole("heading", { name: resolvedTicket.title })
    expect(screen.queryByRole("button", { name: /Close/ })).toBeNull()
    expect(screen.queryByRole("button", { name: "Reopen" })).toBeNull()
    expect(screen.queryByRole("button", { name: /Claim/ })).toBeNull()
    expect(screen.queryByRole("button", { name: /Resolve/ })).toBeNull()
  })

  it("applies an optimistic status transition at once and rolls back with a message on a 409 conflict", async () => {
    const user = userEvent.setup()
    let latestTicket = makeTicketDetail({
      id: 1042,
      status: TicketStatus.OPEN,
      assignee: null,
      version: 1,
    })
    let receivedTransition: TransitionRequest | null = null
    let rejectTransition: () => void = () => undefined

    const conflictingTicket = makeTicketDetail({
      id: 1042,
      status: TicketStatus.IN_PROGRESS,
      assignee: { id: 8, name: "Marta Rocha" },
      version: 2,
    })

    mockApi.use(
      getGetCurrentUserMockHandler(supportAgent),
      getGetTicketMockHandler(() => latestTicket),
      http.post(
        "*/api/v1/tickets/:ticketId/transitions",
        async ({ request }) => {
          receivedTransition = (await request.json()) as TransitionRequest

          await new Promise<void>((resolve) => {
            rejectTransition = resolve
          })

          latestTicket = conflictingTicket

          return HttpResponse.json(
            {
              type: "/problems/version-conflict",
              title: "Someone changed this ticket first",
              status: 409,
              detail: "Ticket #1042 was updated by Marta Rocha",
              current: conflictingTicket,
              changed_by: { id: 8, name: "Marta Rocha" },
            },
            {
              status: 409,
              headers: { "Content-Type": "application/problem+json" },
            },
          )
        },
      ),
    )

    renderTicketDetailApp("/tickets/1042")

    const claimButton = await screen.findByRole("button", { name: /Claim/ })
    await user.click(claimButton)

    const metadata = screen.getByRole("complementary", {
      name: "Ticket metadata",
    })
    expect(within(metadata).getByText("In progress")).toBeInTheDocument()
    expect(within(metadata).getByText("Jo Silva")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /Resolve/ })).toBeDisabled()

    rejectTransition()

    const alert = await screen.findByRole("alert")
    expect(alert).toHaveTextContent(
      "Marta Rocha changed this ticket first. Showing the latest version.",
    )

    await waitFor(() => {
      expect(within(metadata).getByText("Marta Rocha")).toBeInTheDocument()
    })
    expect(receivedTransition).toEqual({
      to_status: TicketStatus.IN_PROGRESS,
      version: 1,
    })
  })

  it("commits a successful status transition and sends the ticket version", async () => {
    const user = userEvent.setup()
    let receivedTransition: TransitionRequest | null = null
    let currentTicket = makeTicketDetail({
      id: 1042,
      status: TicketStatus.OPEN,
      assignee: null,
      version: 3,
    })

    mockApi.use(
      getGetCurrentUserMockHandler(supportAgent),
      getGetTicketMockHandler(() => currentTicket),
      getTransitionTicketMockHandler(async ({ request }) => {
        receivedTransition = await request.json()
        currentTicket = {
          ...currentTicket,
          status: TicketStatus.IN_PROGRESS,
          assignee: { id: supportAgent.id, name: supportAgent.name },
          version: 4,
          history: [
            ...currentTicket.history,
            {
              id: 10,
              type: TicketEventType.STATUS_CHANGED,
              from_status: TicketStatus.OPEN,
              to_status: TicketStatus.IN_PROGRESS,
              actor: { id: supportAgent.id, name: supportAgent.name },
              occurred_at: "2026-12-18T15:05:00Z",
            },
          ],
        }

        return currentTicket
      }),
    )

    renderTicketDetailApp("/tickets/1042")

    await user.click(await screen.findByRole("button", { name: /Claim/ }))

    expect(await screen.findByRole("button", { name: /Resolve/ })).toBeEnabled()
    expect(receivedTransition).toEqual({
      to_status: TicketStatus.IN_PROGRESS,
      version: 3,
    })
    expect(
      screen.getByText("Moved from Open to In progress"),
    ).toBeInTheDocument()
  })

  it("lets the reporter edit an open ticket and hides editing once claimed or for other users", async () => {
    const user = userEvent.setup()
    let receivedEdit: TicketEdit | null = null
    let currentTicket = makeTicketDetail({
      id: 1042,
      title: "Office printer jams",
      description: "Paper jams on tray 2.",
      status: TicketStatus.OPEN,
      priority: Priority.MEDIUM,
      category: Category.FACILITIES,
      reporter: { id: reporterEmployee.id, name: reporterEmployee.name },
      version: 2,
    })

    mockApi.use(
      getGetCurrentUserMockHandler(reporterEmployee),
      getGetTicketMockHandler(() => currentTicket),
      getEditTicketMockHandler(async ({ request }) => {
        receivedEdit = await request.json()
        currentTicket = {
          ...currentTicket,
          title: receivedEdit.title ?? currentTicket.title,
          description: receivedEdit.description ?? currentTicket.description,
          category: receivedEdit.category ?? currentTicket.category,
          priority: receivedEdit.priority ?? currentTicket.priority,
          version: 3,
          history: [
            ...currentTicket.history,
            {
              id: 9,
              type: TicketEventType.EDITED,
              from_status: TicketStatus.OPEN,
              to_status: TicketStatus.OPEN,
              actor: { id: reporterEmployee.id, name: reporterEmployee.name },
              occurred_at: "2026-12-18T14:40:00Z",
            },
          ],
        }

        return currentTicket
      }),
    )

    const { unmount } = renderTicketDetailApp("/tickets/1042")

    await user.click(await screen.findByRole("button", { name: "Edit" }))

    const titleInput = screen.getByLabelText("Title")
    const descriptionInput = screen.getByLabelText("Description")

    expect(titleInput).toHaveValue("Office printer jams")
    expect(descriptionInput).toHaveValue("Paper jams on tray 2.")

    await user.clear(titleInput)
    await user.type(titleInput, "Office printer jams on both trays")
    await user.clear(descriptionInput)
    await user.type(descriptionInput, "Tray 1 and tray 2 jam every page.")

    await user.click(screen.getByRole("button", { name: /Save changes/ }))

    expect(
      await screen.findByRole("heading", {
        name: "Office printer jams on both trays",
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByText("Tray 1 and tray 2 jam every page."),
    ).toBeInTheDocument()
    expect(receivedEdit).toEqual({
      title: "Office printer jams on both trays",
      description: "Tray 1 and tray 2 jam every page.",
      version: 2,
    })

    unmount()

    mockApi.use(
      getGetCurrentUserMockHandler(reporterEmployee),
      getGetTicketMockHandler(
        makeTicketDetail({
          status: TicketStatus.IN_PROGRESS,
          reporter: { id: reporterEmployee.id, name: reporterEmployee.name },
          assignee: { id: supportAgent.id, name: supportAgent.name },
        }),
      ),
    )

    const claimedView = renderTicketDetailApp("/tickets/1042")
    await screen.findByRole("heading", { name: "VPN drops every ten minutes" })
    expect(screen.queryByRole("button", { name: "Edit" })).toBeNull()
    claimedView.unmount()

    mockApi.use(
      getGetCurrentUserMockHandler(otherEmployee),
      getGetTicketMockHandler(
        makeTicketDetail({
          status: TicketStatus.OPEN,
          reporter: { id: reporterEmployee.id, name: reporterEmployee.name },
        }),
      ),
    )

    renderTicketDetailApp("/tickets/1042")
    await screen.findByRole("heading", { name: "VPN drops every ten minutes" })
    expect(screen.queryByRole("button", { name: "Edit" })).toBeNull()
  })

  it("rolls back a reporter edit on 409 conflict and shows the latest ticket", async () => {
    const user = userEvent.setup()
    let latestTicket = makeTicketDetail({
      id: 1042,
      title: "Original title",
      description: "Original description",
      status: TicketStatus.OPEN,
      reporter: { id: reporterEmployee.id, name: reporterEmployee.name },
      version: 1,
    })

    const claimedBySupport = makeTicketDetail({
      id: 1042,
      title: "Original title",
      description: "Original description",
      status: TicketStatus.IN_PROGRESS,
      reporter: { id: reporterEmployee.id, name: reporterEmployee.name },
      assignee: { id: supportAgent.id, name: supportAgent.name },
      version: 2,
    })

    mockApi.use(
      getGetCurrentUserMockHandler(reporterEmployee),
      getGetTicketMockHandler(() => latestTicket),
      http.patch("*/api/v1/tickets/:ticketId", () => {
        latestTicket = claimedBySupport

        return HttpResponse.json(
          {
            type: "/problems/version-conflict",
            title: "Someone changed this ticket first",
            status: 409,
            detail: "Ticket #1042 was updated by Jo Silva",
            changed_by: { id: supportAgent.id, name: supportAgent.name },
          },
          {
            status: 409,
            headers: { "Content-Type": "application/problem+json" },
          },
        )
      }),
    )

    renderTicketDetailApp("/tickets/1042")

    await user.click(await screen.findByRole("button", { name: "Edit" }))

    const titleInput = screen.getByLabelText("Title")
    await user.clear(titleInput)
    await user.type(titleInput, "Stale edit title")
    await user.click(screen.getByRole("button", { name: /Save changes/ }))

    const alert = await screen.findByRole("alert")
    expect(alert).toHaveTextContent(
      "Jo Silva changed this ticket first. Showing the latest version.",
    )

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "Original title" }),
      ).toBeInTheDocument()
      expect(screen.queryByRole("button", { name: "Edit" })).toBeNull()
    })
  })

  it("shows a not-found state when the ticket returns 404", async () => {
    mockApi.use(
      getGetCurrentUserMockHandler(reporterEmployee),
      http.get("*/api/v1/tickets/:ticketId", () =>
        HttpResponse.json(
          {
            type: "/problems/not-found",
            title: "Ticket not found",
            status: 404,
            detail: "Ticket #9999 was not found",
          },
          {
            status: 404,
            headers: { "Content-Type": "application/problem+json" },
          },
        ),
      ),
    )

    renderTicketDetailApp("/tickets/9999")

    expect(
      await screen.findByRole("heading", { name: "Ticket not found" }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole("link", { name: "Back to tickets →" }),
    ).toBeInTheDocument()
  })

  it("shows a loading skeleton while fetching and an error state with retry on failure", async () => {
    const user = userEvent.setup()
    let shouldFail = true
    let releaseInitial: () => void = () => undefined

    mockApi.use(
      getGetCurrentUserMockHandler(supportAgent),
      http.get("*/api/v1/tickets/:ticketId", async () => {
        if (shouldFail) {
          await new Promise<void>((resolve) => {
            releaseInitial = resolve
          })

          return HttpResponse.json(
            {
              type: "/problems/service-unavailable",
              title: "Service unavailable",
              status: 503,
              detail: "The database is temporarily unreachable.",
            },
            {
              status: 503,
              headers: { "Content-Type": "application/problem+json" },
            },
          )
        }

        return HttpResponse.json(
          makeTicketDetail({ id: 1042, title: "Recovered detail" }),
        )
      }),
    )

    renderTicketDetailApp("/tickets/1042")

    expect(
      await screen.findByRole("status", { name: "Loading ticket" }),
    ).toBeInTheDocument()

    releaseInitial()

    const alert = await screen.findByRole("alert")
    expect(alert).toHaveTextContent("The database is temporarily unreachable.")

    shouldFail = false
    await user.click(screen.getByRole("button", { name: "Try again" }))

    expect(
      await screen.findByRole("heading", { name: "Recovered detail" }),
    ).toBeInTheDocument()
  })

  it("lets a support agent change priority and category immediately, disables both selects while saving, and shows a toast", async () => {
    const user = userEvent.setup()
    let receivedPayload: TicketClassification | null = null
    let finishClassification: () => void = () => undefined
    let currentTicket = makeTicketDetail({
      id: 1042,
      status: TicketStatus.IN_PROGRESS,
      category: Category.IT,
      priority: Priority.LOW,
      assignee: { id: supportAgent.id, name: supportAgent.name },
      version: 2,
    })

    mockApi.use(
      getGetCurrentUserMockHandler(supportAgent),
      getGetTicketMockHandler(() => currentTicket),
      getClassifyTicketMockHandler(async ({ request }) => {
        receivedPayload = await request.json()

        await new Promise<void>((resolve) => {
          finishClassification = resolve
        })

        const nextCategory = receivedPayload.category ?? currentTicket.category
        const nextPriority = receivedPayload.priority ?? currentTicket.priority

        currentTicket = {
          ...currentTicket,
          category: nextCategory,
          priority: nextPriority,
          version: currentTicket.version + 1,
          history: [
            ...currentTicket.history,
            {
              id: currentTicket.history.length + 10,
              type: TicketEventType.RECLASSIFIED,
              from_status: null,
              to_status: currentTicket.status,
              category: nextCategory,
              priority: nextPriority,
              actor: { id: supportAgent.id, name: supportAgent.name },
              occurred_at: "2026-12-18T16:00:00Z",
            },
          ],
        }

        return currentTicket
      }),
    )

    renderTicketDetailApp("/tickets/1042")

    const prioritySelect = await screen.findByRole("combobox", {
      name: "Priority",
    })
    const categorySelect = screen.getByRole("combobox", { name: "Category" })

    await user.click(prioritySelect)
    await user.click(screen.getByRole("option", { name: "High" }))

    expect(prioritySelect).toHaveTextContent("High")
    expect(prioritySelect).toBeDisabled()
    expect(categorySelect).toBeDisabled()

    finishClassification()

    expect(await screen.findByText("Priority set to High")).toBeInTheDocument()
    await waitFor(() => {
      expect(prioritySelect).toBeEnabled()
      expect(categorySelect).toBeEnabled()
    })
    expect(receivedPayload).toEqual({
      priority: Priority.HIGH,
      version: 2,
    })
    expect(screen.getByText("Reclassified as IT · High")).toBeInTheDocument()

    await user.click(categorySelect)
    await user.click(screen.getByRole("option", { name: "Facilities" }))
    finishClassification()

    expect(
      await screen.findByText("Category set to Facilities"),
    ).toBeInTheDocument()
    expect(receivedPayload).toEqual({
      category: Category.FACILITIES,
      version: 3,
    })
  })

  it("lets the reporter change priority from the panel while the ticket is open", async () => {
    const user = userEvent.setup()
    let receivedEdit: TicketEdit | null = null
    let currentTicket = makeTicketDetail({
      id: 1042,
      status: TicketStatus.OPEN,
      category: Category.IT,
      priority: Priority.LOW,
      reporter: { id: reporterEmployee.id, name: reporterEmployee.name },
      version: 4,
    })

    mockApi.use(
      getGetCurrentUserMockHandler(reporterEmployee),
      getGetTicketMockHandler(() => currentTicket),
      getEditTicketMockHandler(async ({ request }) => {
        receivedEdit = await request.json()
        currentTicket = {
          ...currentTicket,
          priority: receivedEdit.priority ?? currentTicket.priority,
          version: currentTicket.version + 1,
        }

        return currentTicket
      }),
    )

    renderTicketDetailApp("/tickets/1042")

    const prioritySelect = await screen.findByRole("combobox", {
      name: "Priority",
    })
    await user.click(prioritySelect)
    await user.click(screen.getByRole("option", { name: "Urgent" }))

    await waitFor(() => {
      expect(receivedEdit).toEqual({ priority: Priority.URGENT, version: 4 })
    })
    expect(
      screen.queryByRole("textbox", { name: "Title" }),
    ).not.toBeInTheDocument()
  })

  it("shows read-only classification values once a ticket is claimed and for closed tickets", async () => {
    const openTicket = makeTicketDetail({
      id: 1042,
      status: TicketStatus.IN_PROGRESS,
      category: Category.IT,
      priority: Priority.HIGH,
      reporter: { id: reporterEmployee.id, name: reporterEmployee.name },
      assignee: { id: supportAgent.id, name: supportAgent.name },
    })

    mockApi.use(
      getGetCurrentUserMockHandler(reporterEmployee),
      getGetTicketMockHandler(openTicket),
    )

    const employeeView = renderTicketDetailApp("/tickets/1042")

    await screen.findByRole("heading", { name: openTicket.title })
    const employeeMetadata = screen.getByRole("complementary", {
      name: "Ticket metadata",
    })
    expect(within(employeeMetadata).queryByRole("combobox")).toBeNull()
    expect(within(employeeMetadata).getByText("High")).toBeInTheDocument()
    expect(within(employeeMetadata).getByText("IT")).toBeInTheDocument()

    employeeView.unmount()

    const closedTicket = makeTicketDetail({
      id: 1042,
      status: TicketStatus.CLOSED,
      category: Category.HR,
      priority: Priority.URGENT,
    })

    mockApi.use(
      getGetCurrentUserMockHandler(supportAgent),
      getGetTicketMockHandler(closedTicket),
    )

    renderTicketDetailApp("/tickets/1042")

    await screen.findByRole("heading", { name: closedTicket.title })
    const closedMetadata = screen.getByRole("complementary", {
      name: "Ticket metadata",
    })
    expect(within(closedMetadata).queryByRole("combobox")).toBeNull()
    expect(within(closedMetadata).getByText("Urgent")).toBeInTheDocument()
    expect(within(closedMetadata).getByText("HR")).toBeInTheDocument()
  })

  it("rolls back an optimistic reclassification on a 409 conflict and shows the conflict notice", async () => {
    const user = userEvent.setup()
    let latestTicket = makeTicketDetail({
      id: 1042,
      status: TicketStatus.IN_PROGRESS,
      category: Category.IT,
      priority: Priority.LOW,
      version: 1,
    })
    let rejectClassification: () => void = () => undefined

    const conflictingTicket = makeTicketDetail({
      id: 1042,
      status: TicketStatus.IN_PROGRESS,
      category: Category.FACILITIES,
      priority: Priority.MEDIUM,
      version: 2,
    })

    mockApi.use(
      getGetCurrentUserMockHandler(supportAgent),
      getGetTicketMockHandler(() => latestTicket),
      http.patch("*/api/v1/tickets/:ticketId/classification", async () => {
        await new Promise<void>((resolve) => {
          rejectClassification = resolve
        })

        latestTicket = conflictingTicket

        return HttpResponse.json(
          {
            type: "/problems/version-conflict",
            title: "Someone changed this ticket first",
            status: 409,
            detail: "Ticket #1042 was updated by Marta Rocha",
            current: conflictingTicket,
            changed_by: { id: 8, name: "Marta Rocha" },
          },
          {
            status: 409,
            headers: { "Content-Type": "application/problem+json" },
          },
        )
      }),
    )

    renderTicketDetailApp("/tickets/1042")

    const prioritySelect = await screen.findByRole("combobox", {
      name: "Priority",
    })
    await user.click(prioritySelect)
    await user.click(screen.getByRole("option", { name: "Urgent" }))

    expect(prioritySelect).toHaveTextContent("Urgent")

    rejectClassification()

    const alert = await screen.findByRole("alert")
    expect(alert).toHaveTextContent(
      "Marta Rocha changed this ticket first. Showing the latest version.",
    )

    await waitFor(() => {
      expect(prioritySelect).toHaveTextContent("Medium")
      expect(
        screen.getByRole("combobox", { name: "Category" }),
      ).toHaveTextContent("Facilities")
    })
  })

  it("renders reclassified events in the history timeline with actor and timestamp", async () => {
    const ticket = makeTicketDetail({
      id: 1042,
      status: TicketStatus.IN_PROGRESS,
      category: Category.IT,
      priority: Priority.HIGH,
      history: [
        {
          id: 1,
          type: TicketEventType.CREATED,
          from_status: null,
          to_status: TicketStatus.OPEN,
          category: null,
          priority: null,
          actor: { id: 4, name: "Ana Lima" },
          occurred_at: "2026-12-18T14:20:00Z",
        },
        {
          id: 2,
          type: TicketEventType.RECLASSIFIED,
          from_status: null,
          to_status: TicketStatus.IN_PROGRESS,
          category: Category.IT,
          priority: Priority.HIGH,
          actor: { id: 7, name: "Jo Silva" },
          occurred_at: "2026-12-18T15:10:00Z",
        },
      ],
    })

    mockApi.use(
      getGetCurrentUserMockHandler(reporterEmployee),
      getGetTicketMockHandler(ticket),
    )

    renderTicketDetailApp("/tickets/1042")

    const historySection = await screen.findByRole("region", {
      name: "History",
    })
    expect(
      within(historySection).getByText("Reclassified as IT · High"),
    ).toBeInTheDocument()
    expect(within(historySection).getByText("Jo Silva")).toBeInTheDocument()
  })
})

function renderTicketDetailApp(initialPath: string) {
  const history = createMemoryHistory({ initialEntries: [initialPath] })
  const router = createAppRouter(history)
  const queryClient = createQueryClient()

  queryClient.setDefaultOptions({
    queries: { retry: false },
    mutations: { retry: false },
  })

  const view = render(
    <AppProviders queryClient={queryClient}>
      <RouterProvider router={router} />
    </AppProviders>,
  )

  return { ...view, history, router }
}

function makeTicketDetail(overrides: Partial<TicketDetail> = {}): TicketDetail {
  return {
    id: 1042,
    title: "VPN drops every ten minutes",
    description: "Disconnects repeatedly on office Wi-Fi since yesterday.",
    category: Category.IT,
    priority: Priority.HIGH,
    status: TicketStatus.OPEN,
    reporter: { id: 4, name: "Ana Lima" },
    assignee: null,
    version: 1,
    created_at: "2026-12-18T14:20:00Z",
    updated_at: "2026-12-18T14:20:00Z",
    history: [
      {
        id: 1,
        type: TicketEventType.CREATED,
        from_status: null,
        to_status: TicketStatus.OPEN,
        actor: { id: 4, name: "Ana Lima" },
        occurred_at: "2026-12-18T14:20:00Z",
      },
    ],
    ...overrides,
  }
}
