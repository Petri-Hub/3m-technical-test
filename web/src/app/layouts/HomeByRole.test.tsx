import { RouterProvider, createMemoryHistory } from "@tanstack/react-router"
import { render, screen, waitFor } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import {
  getGetCurrentUserMockHandler,
  getGetCurrentUserResponseMock,
} from "@/api/endpoints/auth/auth.msw"
import {
  getListTicketsMockHandler,
  getListTicketsResponseMock,
} from "@/api/endpoints/tickets/tickets.msw"
import { Role } from "@/api/model"
import { AppProviders, createQueryClient } from "@/app/providers"
import { createAppRouter } from "@/app/router"
import { mockApi } from "@/test/mock-api"

describe("HomeByRole", () => {
  it("shows the employee home page at the root path for employees", async () => {
    mockApi.use(
      getGetCurrentUserMockHandler(
        getGetCurrentUserResponseMock({
          id: 4,
          name: "Ana Lima",
          email: "ana@company.example",
          role: Role.EMPLOYEE,
        }),
      ),
      getListTicketsMockHandler(
        getListTicketsResponseMock({
          items: [],
          total: 0,
          page: 1,
          page_size: 5,
        }),
      ),
    )

    const { router } = renderApp("/")

    expect(
      await screen.findByRole("heading", { name: /how can we help\?/i }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe("/")
  })

  it("redirects support agents from the root path to the ticket queue", async () => {
    mockApi.use(
      getGetCurrentUserMockHandler(
        getGetCurrentUserResponseMock({
          id: 7,
          name: "Jo Silva",
          email: "jo@company.example",
          role: Role.SUPPORT,
        }),
      ),
    )

    const { router } = renderApp("/")

    expect(
      await screen.findByRole("heading", { name: "Tickets" }),
    ).toBeInTheDocument()

    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/tickets")
    })
  })
})

function renderApp(initialPath: string) {
  const history = createMemoryHistory({ initialEntries: [initialPath] })
  const router = createAppRouter(history)
  const queryClient = createQueryClient()

  queryClient.setDefaultOptions({
    queries: { retry: false },
    mutations: { retry: false },
  })

  render(
    <AppProviders queryClient={queryClient}>
      <RouterProvider router={router} />
    </AppProviders>,
  )

  return { router, queryClient }
}
