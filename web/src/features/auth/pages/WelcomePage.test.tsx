import { RouterProvider, createMemoryHistory } from "@tanstack/react-router"
import { act, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { HttpResponse, http } from "msw"
import { afterEach, describe, expect, it, vi } from "vitest"
import {
  getGetCurrentUserMockHandler,
  getGetCurrentUserResponseMock,
} from "@/api/endpoints/auth/auth.msw"
import { Role } from "@/api/model"
import { AppProviders, createQueryClient } from "@/app/providers"
import { createAppRouter } from "@/app/router"
import { mockApi } from "@/test/mock-api"

describe("Welcome page", () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it("redirects unauthenticated visitors to sign in", async () => {
    mockApi.use(http.get("*/api/v1/auth/me", () => unauthenticatedResponse()))

    const { router } = renderApp("/welcome")

    expect(
      await screen.findByRole("heading", { name: "Sign in" }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe("/sign-in")
  })

  it("greets the signed-in user by first name and navigates when the button is clicked", async () => {
    const user = userEvent.setup()
    const employee = getGetCurrentUserResponseMock({
      id: 14,
      name: "Ana Lima",
      email: "ana@company.example",
      role: Role.EMPLOYEE,
    })
    mockApi.use(getGetCurrentUserMockHandler(employee))

    const { router } = renderApp("/welcome?redirect=/tickets?page=2")

    expect(
      await screen.findByRole("heading", { name: "Welcome, Ana" }),
    ).toBeInTheDocument()
    expect(screen.getByText("Account created")).toBeInTheDocument()
    expect(
      screen.getByText("Taking you there in 5 seconds…"),
    ).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: /Go to your home/ }))

    expect(
      await screen.findByRole("heading", { name: "Tickets" }),
    ).toBeInTheDocument()
    expect(router.state.location.href).toBe("/tickets?page=2")
  })

  it("counts down and navigates automatically after five seconds", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] })

    const employee = getGetCurrentUserResponseMock({
      id: 15,
      name: "Ana Lima",
      email: "ana@company.example",
      role: Role.EMPLOYEE,
    })
    mockApi.use(getGetCurrentUserMockHandler(employee))

    const { router } = renderApp("/welcome")

    expect(
      await screen.findByRole("heading", { name: "Welcome, Ana" }),
    ).toBeInTheDocument()
    expect(
      screen.getByText("Taking you there in 5 seconds…"),
    ).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(1000)
    })
    expect(
      screen.getByText("Taking you there in 4 seconds…"),
    ).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(3000)
    })
    expect(
      screen.getByText("Taking you there in 1 second…"),
    ).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(1000)
    })

    expect(
      await screen.findByRole("heading", { name: /how can we help\?/i }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe("/")
  })
})

function renderApp(initialPath: string) {
  const history = createMemoryHistory({ initialEntries: [initialPath] })
  const router = createAppRouter(history)
  const queryClient = createQueryClient()

  render(
    <AppProviders queryClient={queryClient}>
      <RouterProvider router={router} />
    </AppProviders>,
  )

  return { router, queryClient }
}

function unauthenticatedResponse() {
  return HttpResponse.json(
    {
      type: "/problems/unauthenticated",
      title: "Authentication required",
      status: 401,
    },
    {
      status: 401,
      headers: { "Content-Type": "application/problem+json" },
    },
  )
}
