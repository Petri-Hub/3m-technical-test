import { RouterProvider, createMemoryHistory } from "@tanstack/react-router"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { HttpResponse, http } from "msw"
import { beforeAll, beforeEach, describe, expect, it } from "vitest"
import {
  getGetCurrentUserMockHandler,
  getGetCurrentUserResponseMock,
} from "@/api/endpoints/auth/auth.msw"
import { getGetTicketQueryKey } from "@/api/endpoints/tickets/tickets"
import {
  getCreateTicketMockHandler,
  getCreateTicketResponseMock,
  getListTicketsMockHandler,
} from "@/api/endpoints/tickets/tickets.msw"
import {
  Category,
  Priority,
  Role,
  TicketStatus,
  type NewTicket,
  type TicketPage,
  type TicketSummary,
} from "@/api/model"
import { AppProviders, createQueryClient } from "@/app/providers"
import { createAppRouter } from "@/app/router"
import { mockApi } from "@/test/mock-api"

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

beforeEach(() => {
  mockApi.use(
    getGetCurrentUserMockHandler(
      getGetCurrentUserResponseMock({
        id: 4,
        name: "Ana Lima",
        email: "ana@company.example",
        role: Role.EMPLOYEE,
      }),
    ),
  )
})

describe("EmployeeHomePage", () => {
  it("shows five more tickets each time Show more is pressed, until all are shown", async () => {
    const user = userEvent.setup()
    const allTickets = Array.from({ length: 7 }, (_, index) =>
      makeTicket({
        id: 2000 - index,
        title: `Ticket number ${String(index + 1)}`,
      }),
    )

    mockApi.use(
      getListTicketsMockHandler(({ request }) => {
        const pageSize = Number(
          new URL(request.url).searchParams.get("page_size"),
        )

        return {
          items: allTickets.slice(0, pageSize),
          total: allTickets.length,
          page: 1,
          page_size: pageSize,
        }
      }),
    )

    renderEmployeeHome()

    const list = await screen.findByRole("list", { name: "Recent tickets" })
    expect(within(list).getAllByRole("listitem")).toHaveLength(5)

    await user.click(screen.getByRole("button", { name: "Show more" }))

    await waitFor(() => {
      expect(within(list).getAllByRole("listitem")).toHaveLength(7)
    })
    expect(screen.queryByRole("button", { name: "Show more" })).toBeNull()
  })

  it("loads the five most recent tickets as linked cards with badges and relative updated time", async () => {
    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString()
    const capturedUrls: URL[] = []

    mockApi.use(
      getListTicketsMockHandler(({ request }) => {
        capturedUrls.push(new URL(request.url))

        return makeTicketPage([
          makeTicket({
            id: 1042,
            title: "VPN drops every ten minutes",
            status: TicketStatus.OPEN,
            priority: Priority.HIGH,
            updated_at: twoHoursAgo,
          }),
          makeTicket({
            id: 1041,
            title: "Projector in 3B won't turn on",
            status: TicketStatus.IN_PROGRESS,
            priority: Priority.MEDIUM,
            updated_at: twoHoursAgo,
          }),
        ])
      }),
    )

    renderEmployeeHome()

    const list = await screen.findByRole("list", { name: "Recent tickets" })
    const items = within(list).getAllByRole("listitem")

    expect(items).toHaveLength(2)

    const firstCard = within(list).getByRole("link", {
      name: /VPN drops every ten minutes/,
    })
    expect(firstCard).toHaveAttribute("href", "/tickets/1042")
    expect(within(firstCard).getByText("#1042")).toBeInTheDocument()
    expect(within(firstCard).getByText("2h ago")).toBeInTheDocument()
    expect(within(firstCard).getByText("Open")).toBeInTheDocument()
    expect(within(firstCard).getByText("High")).toBeInTheDocument()

    expect(
      screen.getByRole("link", { name: /All your tickets/ }),
    ).toHaveAttribute("href", "/tickets")

    const firstUrl = capturedUrls[0]
    expect(firstUrl).toBeDefined()
    if (firstUrl !== undefined) {
      expect(firstUrl.searchParams.get("page")).toBe("1")
      expect(firstUrl.searchParams.get("page_size")).toBe("5")
      expect(firstUrl.searchParams.get("sort")).toBe("created")
      expect(firstUrl.searchParams.get("order")).toBe("desc")
    }
  })

  it("shows the empty state when the employee has no tickets yet", async () => {
    mockApi.use(getListTicketsMockHandler(makeTicketPage([])))

    renderEmployeeHome()

    expect(
      await screen.findByText(
        "No tickets yet. Describe a problem above to open your first one.",
      ),
    ).toBeInTheDocument()
    expect(
      screen.getByRole("link", { name: /All your tickets/ }),
    ).toHaveAttribute("href", "/tickets")
  })

  it("shows a retry box when loading recent tickets fails and recovers on retry", async () => {
    const user = userEvent.setup()
    let attempts = 0

    mockApi.use(
      http.get("*/api/v1/tickets", () => {
        attempts += 1

        if (attempts === 1) {
          return HttpResponse.json(
            {
              type: "/problems/internal-error",
              title: "Database busy",
              status: 503,
              detail: "Service temporarily unavailable.",
            },
            {
              status: 503,
              headers: { "Content-Type": "application/problem+json" },
            },
          )
        }

        return HttpResponse.json(
          makeTicketPage([
            makeTicket({
              id: 1050,
              title: "Monitor flickers after waking from sleep",
            }),
          ]),
        )
      }),
    )

    renderEmployeeHome()

    expect(
      await screen.findByText("Service temporarily unavailable."),
    ).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Try again" }))

    expect(
      await screen.findByRole("link", {
        name: /Monitor flickers after waking from sleep/,
      }),
    ).toBeInTheDocument()
  })

  it("submits from the composer, clears it, caches the ticket, refreshes the list and stays on home", async () => {
    const user = userEvent.setup()
    let receivedBody: NewTicket | null = null
    const items: TicketSummary[] = [
      makeTicket({ id: 1041, title: "Existing ticket" }),
    ]

    mockApi.use(
      getListTicketsMockHandler(() => makeTicketPage(items)),
      getCreateTicketMockHandler(async ({ request }) => {
        receivedBody = await request.json()
        const created = getCreateTicketResponseMock({
          id: 1099,
          title: receivedBody.title,
          description: receivedBody.description,
          category: receivedBody.category,
          priority: receivedBody.priority,
          status: TicketStatus.OPEN,
          updated_at: new Date().toISOString(),
        })

        items.unshift({
          id: created.id,
          title: created.title,
          category: created.category,
          priority: created.priority,
          status: created.status,
          reporter: created.reporter,
          assignee: created.assignee,
          version: created.version,
          created_at: created.created_at,
          updated_at: created.updated_at,
        })

        return created
      }),
    )

    const { history, queryClient } = renderEmployeeHome()

    const textarea = await screen.findByLabelText("What's wrong?")
    await user.type(
      textarea,
      "Badge printer in lobby jams{enter}Stops halfway through thick cards.",
    )

    await user.click(screen.getByLabelText("Category"))
    await user.click(await screen.findByRole("option", { name: "Facilities" }))

    await user.click(screen.getByLabelText("Priority"))
    await user.click(await screen.findByRole("option", { name: "High" }))

    await user.click(screen.getByRole("button", { name: /Send/ }))

    expect(
      await screen.findByRole("link", {
        name: /Badge printer in lobby jams/,
      }),
    ).toBeInTheDocument()
    expect(
      await screen.findByText(
        "Your issue was submitted. You can already close Helpdesk.",
      ),
    ).toBeInTheDocument()
    expect(textarea).toHaveValue("")
    expect(history.location.pathname).toBe("/")
    expect(receivedBody).toEqual({
      title: "Badge printer in lobby jams",
      description:
        "Badge printer in lobby jams\nStops halfway through thick cards.",
      category: Category.FACILITIES,
      priority: Priority.HIGH,
    })
    expect(queryClient.getQueryData(getGetTicketQueryKey(1099))).toBeDefined()
  })

  it("submits with Ctrl+Enter using default category Other and priority Medium", async () => {
    const user = userEvent.setup()
    let receivedBody: NewTicket | null = null

    mockApi.use(
      getListTicketsMockHandler(makeTicketPage([])),
      getCreateTicketMockHandler(async ({ request }) => {
        receivedBody = await request.json()

        return getCreateTicketResponseMock({
          id: 1102,
          title: receivedBody.title,
          description: receivedBody.description,
          category: receivedBody.category,
          priority: receivedBody.priority,
        })
      }),
    )

    renderEmployeeHome()

    const textarea = await screen.findByLabelText("What's wrong?")
    await user.type(textarea, "Keyboard shortcut submits the ticket")
    await user.keyboard("{Control>}{Enter}{/Control}")

    await waitFor(() => {
      expect(receivedBody).toEqual({
        title: "Keyboard shortcut submits the ticket",
        description: "Keyboard shortcut submits the ticket",
        category: Category.OTHER,
        priority: Priority.MEDIUM,
      })
    })
  })

  it("shows a field error instead of sending when the derived title is too short", async () => {
    const user = userEvent.setup()
    let submitted = false

    mockApi.use(
      getListTicketsMockHandler(makeTicketPage([])),
      getCreateTicketMockHandler(() => {
        submitted = true
        return getCreateTicketResponseMock({ id: 2001 })
      }),
    )

    renderEmployeeHome()

    const textarea = await screen.findByLabelText("What's wrong?")
    await user.type(textarea, "Hi")
    await user.click(screen.getByRole("button", { name: /Send/ }))

    expect(
      await screen.findByText("Describe the problem in a few more words"),
    ).toBeInTheDocument()
    expect(textarea).toHaveAttribute("aria-invalid", "true")
    expect(submitted).toBe(false)
  })

  it("maps 422 title and description errors onto the composer textarea and keeps the text", async () => {
    const user = userEvent.setup()

    mockApi.use(
      getListTicketsMockHandler(makeTicketPage([])),
      http.post("*/api/v1/tickets", () =>
        HttpResponse.json(
          {
            type: "/problems/validation-error",
            title: "Validation failed",
            status: 422,
            detail: "One or more fields are invalid.",
            errors: [{ field: "title", message: "Title must not be blank." }],
          },
          {
            status: 422,
            headers: { "Content-Type": "application/problem+json" },
          },
        ),
      ),
    )

    renderEmployeeHome()

    const textarea = await screen.findByLabelText("What's wrong?")
    await user.type(textarea, "Valid text rejected by server")
    await user.click(screen.getByRole("button", { name: /Send/ }))

    expect(
      await screen.findByText("Title must not be blank."),
    ).toBeInTheDocument()
    expect(textarea).toHaveAttribute("aria-invalid", "true")
    expect(textarea).toHaveValue("Valid text rejected by server")
  })

  it("shows non-validation Problem Details in an alert box below the composer", async () => {
    const user = userEvent.setup()

    mockApi.use(
      getListTicketsMockHandler(makeTicketPage([])),
      http.post("*/api/v1/tickets", () =>
        HttpResponse.json(
          {
            type: "/problems/rate-limited",
            title: "Too many requests",
            status: 429,
            detail: "Please wait a moment before creating another ticket.",
          },
          {
            status: 429,
            headers: { "Content-Type": "application/problem+json" },
          },
        ),
      ),
    )

    renderEmployeeHome()

    const textarea = await screen.findByLabelText("What's wrong?")
    await user.type(textarea, "Printer queue is stuck again")
    await user.click(screen.getByRole("button", { name: /Send/ }))

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Please wait a moment before creating another ticket.",
    )
    expect(textarea).toHaveValue("Printer queue is stuck again")
  })
})

function renderEmployeeHome() {
  const history = createMemoryHistory({ initialEntries: ["/"] })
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

  return { ...view, history, router, queryClient }
}

function makeTicket(overrides: Partial<TicketSummary> = {}): TicketSummary {
  const now = new Date().toISOString()

  return {
    id: 1001,
    title: "VPN drops every ten minutes",
    status: TicketStatus.OPEN,
    priority: Priority.MEDIUM,
    category: Category.IT,
    reporter: { id: 4, name: "Ana Lima" },
    assignee: null,
    version: 1,
    created_at: now,
    updated_at: now,
    ...overrides,
  }
}

function makeTicketPage(items: TicketSummary[]): TicketPage {
  return {
    items,
    total: items.length,
    page: 1,
    page_size: 5,
  }
}
