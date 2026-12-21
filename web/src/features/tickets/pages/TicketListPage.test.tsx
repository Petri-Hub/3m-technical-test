import { RouterProvider, createMemoryHistory } from "@tanstack/react-router"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { HttpResponse, http } from "msw"
import { describe, expect, it } from "vitest"
import {
  getGetTicketMockHandler,
  getGetTicketResponseMock,
  getListTicketsMockHandler,
} from "@/api/endpoints/tickets/tickets.msw"
import {
  Category,
  Priority,
  TicketStatus,
  type TicketPage,
  type TicketSummary,
} from "@/api/model"
import { AppProviders, createQueryClient } from "@/app/providers"
import { createAppRouter } from "@/app/router"
import { mockApi } from "@/test/mock-api"

describe("TicketListPage", () => {
  it("renders tickets in the table with numbers, badges, people and relative time", async () => {
    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString()
    mockApi.use(
      getListTicketsMockHandler(
        makeTicketPage([
          makeTicket({
            id: 1042,
            title: "VPN drops every ten minutes",
            status: TicketStatus.OPEN,
            priority: Priority.HIGH,
            category: Category.IT,
            reporter: { id: 4, name: "Ana Lima" },
            assignee: null,
            created_at: twoHoursAgo,
          }),
          makeTicket({
            id: 1041,
            title: "Projector in 3B won't turn on",
            status: TicketStatus.IN_PROGRESS,
            priority: Priority.MEDIUM,
            category: Category.FACILITIES,
            reporter: { id: 5, name: "Bruno Costa" },
            assignee: { id: 7, name: "Jo Silva" },
            created_at: twoHoursAgo,
          }),
        ]),
      ),
    )

    renderTicketsApp("/tickets")

    const table = await screen.findByRole("table")
    const rows = within(table).getAllByRole("row")
    expect(rows).toHaveLength(3)

    const firstRow = rows[1]
    expect(firstRow).toBeDefined()
    if (!firstRow) {
      return
    }
    expect(within(firstRow).getByText("#1042")).toBeInTheDocument()
    expect(
      within(firstRow).getByRole("link", {
        name: "VPN drops every ten minutes",
      }),
    ).toHaveAttribute("href", "/tickets/1042")
    expect(within(firstRow).getByText("Open")).toBeInTheDocument()
    expect(within(firstRow).getByText("High")).toBeInTheDocument()
    expect(within(firstRow).getByText("IT")).toBeInTheDocument()
    expect(within(firstRow).getByText("Ana Lima")).toBeInTheDocument()
    expect(within(firstRow).getByText("—")).toBeInTheDocument()
    expect(within(firstRow).getByText("2h ago")).toBeInTheDocument()

    const secondRow = rows[2]
    expect(secondRow).toBeDefined()
    if (!secondRow) {
      return
    }
    expect(within(secondRow).getByText("In progress")).toBeInTheDocument()
    expect(within(secondRow).getByText("Jo Silva")).toBeInTheDocument()
  })

  it("writes filters and sort to the URL and preserves them across a reload", async () => {
    const user = userEvent.setup()
    const recordedUrls: URL[] = []

    mockApi.use(
      getListTicketsMockHandler(({ request }) => {
        recordedUrls.push(new URL(request.url))
        return makeTicketPage([makeTicket({ id: 1042 })], { total: 1 })
      }),
    )

    const { history, unmount } = renderTicketsApp("/tickets")
    await screen.findByRole("table")

    await user.click(screen.getByRole("button", { name: "Status" }))
    await user.click(
      await screen.findByRole("menuitemcheckbox", { name: "Open" }),
    )
    await user.click(
      await screen.findByRole("menuitemcheckbox", { name: "In progress" }),
    )
    await user.keyboard("{Escape}")

    await user.click(screen.getByRole("button", { name: "Category" }))
    await user.click(
      await screen.findByRole("menuitemcheckbox", { name: "IT" }),
    )
    await user.keyboard("{Escape}")

    await user.click(screen.getByRole("button", { name: "Priority" }))
    await user.click(
      await screen.findByRole("menuitemcheckbox", { name: "Urgent" }),
    )
    await user.keyboard("{Escape}")

    await user.click(screen.getByRole("button", { name: "Sort by" }))
    await user.click(
      await screen.findByRole("menuitemradio", { name: "Priority" }),
    )

    await user.click(screen.getByRole("button", { name: "Sort order" }))
    await user.click(
      await screen.findByRole("menuitemradio", { name: "Ascending" }),
    )

    await waitFor(() => {
      const lastRequest = recordedUrls.at(-1)
      expect(lastRequest?.searchParams.getAll("status")).toEqual([
        "OPEN",
        "IN_PROGRESS",
      ])
      expect(lastRequest?.searchParams.getAll("category")).toEqual(["IT"])
      expect(lastRequest?.searchParams.getAll("priority")).toEqual(["URGENT"])
      expect(lastRequest?.searchParams.get("sort")).toBe("priority")
      expect(lastRequest?.searchParams.get("order")).toBe("asc")
    })

    const savedUrl = history.location.href
    expect(savedUrl).toContain("OPEN")
    expect(savedUrl).toContain("IN_PROGRESS")
    expect(savedUrl).toContain("sort=priority")
    expect(savedUrl).toContain("order=asc")

    unmount()
    recordedUrls.length = 0

    renderTicketsApp(savedUrl)
    await screen.findByRole("table")

    await waitFor(() => {
      const reloadedRequest = recordedUrls.at(-1)
      expect(reloadedRequest?.searchParams.getAll("status")).toEqual([
        "OPEN",
        "IN_PROGRESS",
      ])
      expect(reloadedRequest?.searchParams.getAll("category")).toEqual(["IT"])
      expect(reloadedRequest?.searchParams.getAll("priority")).toEqual([
        "URGENT",
      ])
      expect(reloadedRequest?.searchParams.get("sort")).toBe("priority")
      expect(reloadedRequest?.searchParams.get("order")).toBe("asc")
    })

    expect(screen.getByRole("button", { name: "Sort by" })).toHaveTextContent(
      "Priority",
    )
    expect(
      screen.getByRole("button", { name: "Sort order" }),
    ).toHaveTextContent("Ascending")
  })

  it("displays numbered pagination and updates the page in the URL", async () => {
    const user = userEvent.setup()
    const requestedPages: string[] = []

    mockApi.use(
      getListTicketsMockHandler(({ request }) => {
        const pageParam = new URL(request.url).searchParams.get("page") ?? "1"
        requestedPages.push(pageParam)
        const page = Number(pageParam)

        return makeTicketPage(
          [
            makeTicket({
              id: 1000 + page,
              title: `Ticket on page ${pageParam}`,
            }),
          ],
          { page, page_size: 25, total: 60 },
        )
      }),
    )

    const { history } = renderTicketsApp("/tickets")

    expect(
      await screen.findByText("Page 1 of 3 · 60 tickets"),
    ).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Prev" })).toBeDisabled()
    expect(screen.getByRole("button", { name: "Next" })).toBeEnabled()

    await user.click(screen.getByRole("button", { name: "2" }))

    expect(
      await screen.findByText("Page 2 of 3 · 60 tickets"),
    ).toBeInTheDocument()
    expect(history.location.href).toContain("page=2")
    expect(requestedPages).toContain("2")

    await user.click(screen.getByRole("button", { name: "Next" }))

    expect(
      await screen.findByText("Page 3 of 3 · 60 tickets"),
    ).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled()
  })

  it("shows an empty state when no tickets exist and when filters match nothing", async () => {
    const user = userEvent.setup()

    mockApi.use(
      getListTicketsMockHandler(
        makeTicketPage([], { page: 1, page_size: 25, total: 0 }),
      ),
    )

    const { unmount } = renderTicketsApp("/tickets")

    expect(await screen.findByText("No tickets yet.")).toBeInTheDocument()
    expect(
      screen.getAllByRole("link", { name: /New ticket/ }).length,
    ).toBeGreaterThanOrEqual(2)

    unmount()

    renderTicketsApp("/tickets?status=CLOSED")

    expect(
      await screen.findByText("No tickets match the active filters."),
    ).toBeInTheDocument()

    const clearButtons = screen.getAllByRole("button", {
      name: "Clear filters",
    })
    const emptyStateClear = clearButtons.at(-1)
    expect(emptyStateClear).toBeDefined()
    if (!emptyStateClear) {
      return
    }

    await user.click(emptyStateClear)

    expect(await screen.findByText("No tickets yet.")).toBeInTheDocument()
  })

  it("debounces typing in the search input, updates the URL search param and resets page to 1", async () => {
    const user = userEvent.setup()
    const recordedUrls: URL[] = []

    mockApi.use(
      getListTicketsMockHandler(({ request }) => {
        recordedUrls.push(new URL(request.url))
        return makeTicketPage([makeTicket({ id: 1042 })], {
          page: 1,
          page_size: 25,
          total: 60,
        })
      }),
    )

    const { history } = renderTicketsApp("/tickets?page=2")
    await screen.findByRole("table")

    const searchInput = screen.getByPlaceholderText("Search tickets or #id")
    await user.type(searchInput, "vpn")

    expect(history.location.href).not.toContain("search=vpn")

    await waitFor(() => {
      expect(history.location.href).toContain("search=vpn")
      expect(history.location.href).not.toContain("page=2")
      expect(recordedUrls.at(-1)?.searchParams.get("search")).toBe("vpn")
      expect(recordedUrls.at(-1)?.searchParams.get("page")).toBe("1")
    })

    await user.click(screen.getByRole("button", { name: "Clear search" }))

    await waitFor(() => {
      expect(searchInput).toHaveValue("")
      expect(history.location.href).not.toContain("search=")
      expect(recordedUrls.at(-1)?.searchParams.get("search")).toBeNull()
    })

    history.back()

    await waitFor(() => {
      expect(searchInput).toHaveValue("vpn")
      expect(history.location.href).toContain("search=vpn")
    })
  })

  it("shows a search empty state and syncs the draft input when clearing filters", async () => {
    const user = userEvent.setup()

    mockApi.use(
      getListTicketsMockHandler(({ request }) => {
        const searchParam = new URL(request.url).searchParams.get("search")
        if (searchParam === "nonexistent") {
          return makeTicketPage([], { page: 1, page_size: 25, total: 0 })
        }

        return makeTicketPage([makeTicket({ id: 1042 })], {
          page: 1,
          page_size: 25,
          total: 1,
        })
      }),
    )

    const { history } = renderTicketsApp("/tickets?search=nonexistent")

    expect(
      await screen.findByText("No tickets match “nonexistent”."),
    ).toBeInTheDocument()

    const searchInput = screen.getByPlaceholderText("Search tickets or #id")
    expect(searchInput).toHaveValue("nonexistent")

    const clearButtons = screen.getAllByRole("button", {
      name: "Clear filters",
    })
    const emptyStateClear = clearButtons.at(-1)
    expect(emptyStateClear).toBeDefined()
    if (!emptyStateClear) {
      return
    }

    await user.click(emptyStateClear)

    await screen.findByRole("table")
    expect(searchInput).toHaveValue("")
    expect(history.location.href).not.toContain("search=")
  })

  it("updates the search input from the mobile filter sheet", async () => {
    const user = userEvent.setup()

    mockApi.use(
      getListTicketsMockHandler(
        makeTicketPage([makeTicket({ id: 1042 })], { total: 1 }),
      ),
    )

    const { history } = renderTicketsApp("/tickets")
    await screen.findByRole("table")

    await user.click(screen.getByRole("button", { name: "Filters" }))

    const dialog = await screen.findByRole("dialog")
    const mobileSearchInput = within(dialog).getByPlaceholderText(
      "Search tickets or #id",
    )
    await user.type(mobileSearchInput, "#1042")

    await waitFor(() => {
      expect(history.location.href).toContain("search=")
      expect(decodeURIComponent(history.location.href)).toContain("#1042")
    })
  })

  it("shows an error state and retries when the queue request fails", async () => {
    const user = userEvent.setup()
    let shouldFail = true

    mockApi.use(
      http.get("*/api/v1/tickets", () => {
        if (shouldFail) {
          return HttpResponse.json(
            {
              type: "/problems/service-unavailable",
              title: "Database unavailable",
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
          makeTicketPage([makeTicket({ id: 1099, title: "Recovered ticket" })]),
        )
      }),
    )

    renderTicketsApp("/tickets")

    const alert = await screen.findByRole("alert")
    expect(alert).toHaveTextContent("The database is temporarily unreachable.")

    shouldFail = false
    await user.click(screen.getByRole("button", { name: "Try again" }))

    const table = await screen.findByRole("table")
    expect(within(table).getByText("Recovered ticket")).toBeInTheDocument()
  })

  it("navigates to the ticket detail route when a ticket row is clicked", async () => {
    const user = userEvent.setup()

    mockApi.use(
      getListTicketsMockHandler(
        makeTicketPage([
          makeTicket({ id: 1042, title: "VPN drops every ten minutes" }),
        ]),
      ),
      getGetTicketMockHandler(
        getGetTicketResponseMock({
          id: 1042,
          title: "VPN drops every ten minutes",
        }),
      ),
    )

    const { history } = renderTicketsApp("/tickets")

    const table = await screen.findByRole("table")
    await user.click(
      within(table).getByRole("link", { name: "VPN drops every ten minutes" }),
    )

    expect(
      await screen.findByRole("heading", {
        name: "VPN drops every ten minutes",
      }),
    ).toBeInTheDocument()
    expect(screen.getByText("Ticket #1042")).toBeInTheDocument()
    expect(history.location.pathname).toBe("/tickets/1042")
  })

  it("shows loading skeletons while tickets are fetched and links to the new ticket form", async () => {
    const user = userEvent.setup()
    let releaseTickets: () => void = () => undefined
    const pendingPage = new Promise<TicketPage>((resolve) => {
      releaseTickets = () => {
        resolve(makeTicketPage([makeTicket({ id: 1050 })]))
      }
    })

    mockApi.use(getListTicketsMockHandler(() => pendingPage))

    const { history } = renderTicketsApp("/tickets")

    expect(
      await screen.findByRole("status", { name: "Loading tickets" }),
    ).toBeInTheDocument()

    releaseTickets()
    await screen.findByRole("table")

    await user.click(screen.getByRole("link", { name: /New ticket/ }))

    expect(
      await screen.findByRole("heading", { name: "New ticket" }),
    ).toBeInTheDocument()
    expect(history.location.pathname).toBe("/tickets/new")
  })
})

function renderTicketsApp(initialPath: string) {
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

function makeTicket(overrides: Partial<TicketSummary> = {}): TicketSummary {
  const now = new Date().toISOString()

  return {
    id: 1042,
    title: "VPN drops every ten minutes",
    category: Category.IT,
    priority: Priority.HIGH,
    status: TicketStatus.OPEN,
    reporter: { id: 4, name: "Ana Lima" },
    assignee: null,
    version: 1,
    created_at: now,
    updated_at: now,
    ...overrides,
  }
}

function makeTicketPage(
  items: TicketSummary[],
  overrides: Partial<TicketPage> = {},
): TicketPage {
  return {
    items,
    total: items.length,
    page: 1,
    page_size: 25,
    ...overrides,
  }
}
