import { RouterProvider, createMemoryHistory } from "@tanstack/react-router"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { HttpResponse, http } from "msw"
import { afterEach, describe, expect, it, vi } from "vitest"
import {
  getDemoSignInMockHandler,
  getGetCurrentUserMockHandler,
  getGetCurrentUserResponseMock,
  getSignInMockHandler,
} from "@/api/endpoints/auth/auth.msw"
import { Role } from "@/api/model"
import { AppProviders, createQueryClient } from "@/app/providers"
import { createAppRouter } from "@/app/router"
import { mockApi } from "@/test/mock-api"

describe("Sign-in and route guard", () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it("redirects an unauthenticated visitor to sign in and returns to the requested page after signing in", async () => {
    const user = userEvent.setup()
    const employee = getGetCurrentUserResponseMock({
      id: 4,
      name: "Ana Lima",
      email: "ana@company.example",
      role: Role.EMPLOYEE,
    })
    let signedIn = false
    let submittedBody: unknown

    mockApi.use(
      http.get("*/api/v1/auth/me", () =>
        signedIn ? HttpResponse.json(employee) : unauthenticatedResponse(),
      ),
      getSignInMockHandler(async ({ request }) => {
        submittedBody = await request.json()
        signedIn = true
        return employee
      }),
    )

    const { router } = renderApp("/tickets?page=2")

    expect(
      await screen.findByRole("heading", { name: "Sign in" }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe("/sign-in")
    expect(router.state.location.searchStr).toContain(
      encodeURIComponent("/tickets?page=2"),
    )

    await user.type(screen.getByLabelText("Email"), "ana@company.example")
    await user.type(screen.getByLabelText("Password"), "correct-horse-battery")
    await user.click(screen.getByRole("button", { name: /Sign in/ }))

    expect(
      await screen.findByRole("heading", { name: "Tickets" }),
    ).toBeInTheDocument()
    expect(submittedBody).toEqual({
      email: "ana@company.example",
      password: "correct-horse-battery",
    })
    expect(router.state.location.href).toBe("/tickets?page=2")
  })

  it("redirects a signed-in user visiting sign in to the tickets page", async () => {
    const support = getGetCurrentUserResponseMock({
      id: 7,
      name: "Jo Silva",
      email: "jo@company.example",
      role: Role.SUPPORT,
    })
    mockApi.use(getGetCurrentUserMockHandler(support))

    const { router } = renderApp("/sign-in")

    expect(
      await screen.findByRole("heading", { name: "Tickets" }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe("/tickets")
  })

  it("shows the API error below the form when sign-in fails", async () => {
    const user = userEvent.setup()
    mockApi.use(
      http.get("*/api/v1/auth/me", () => unauthenticatedResponse()),
      http.post("*/api/v1/auth/login", () =>
        HttpResponse.json(
          {
            type: "/problems/unauthenticated",
            title: "Invalid credentials",
            status: 401,
            detail: "Invalid email or password.",
          },
          {
            status: 401,
            headers: { "Content-Type": "application/problem+json" },
          },
        ),
      ),
    )

    renderApp("/sign-in")

    await user.type(
      await screen.findByLabelText("Email"),
      "ana@company.example",
    )
    await user.type(screen.getByLabelText("Password"), "wrong-password")
    await user.click(screen.getByRole("button", { name: /Sign in/ }))

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Invalid email or password.",
    )
  })

  it("hides demo sign-in buttons when demo mode is off", async () => {
    vi.stubEnv("VITE_DEMO_MODE", "false")
    mockApi.use(http.get("*/api/v1/auth/me", () => unauthenticatedResponse()))

    renderApp("/sign-in")

    expect(
      await screen.findByRole("heading", { name: "Sign in" }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole("button", { name: /Continue as employee/ }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole("button", { name: /Continue as support agent/ }),
    ).not.toBeInTheDocument()
  })

  it("shows demo sign-in buttons in demo mode and signs in as the chosen role", async () => {
    const user = userEvent.setup()
    vi.stubEnv("VITE_DEMO_MODE", "true")
    const agent = getGetCurrentUserResponseMock({
      id: 7,
      name: "Jo Silva",
      email: "jo@company.example",
      role: Role.SUPPORT,
    })
    let signedIn = false
    let chosenBody: unknown

    mockApi.use(
      http.get("*/api/v1/auth/me", () =>
        signedIn ? HttpResponse.json(agent) : unauthenticatedResponse(),
      ),
      getDemoSignInMockHandler(async ({ request }) => {
        chosenBody = await request.json()
        signedIn = true
        return agent
      }),
    )

    renderApp("/sign-in")

    const employeeButton = await screen.findByRole("button", {
      name: /Continue as employee/,
    })
    const supportButton = screen.getByRole("button", {
      name: /Continue as support agent/,
    })
    expect(employeeButton).toBeInTheDocument()

    await user.click(supportButton)

    expect(
      await screen.findByRole("heading", { name: "Tickets" }),
    ).toBeInTheDocument()
    expect(chosenBody).toEqual({ role: Role.SUPPORT })
  })

  it("ignores external redirect parameters after signing in", async () => {
    const user = userEvent.setup()
    const employee = getGetCurrentUserResponseMock({
      id: 4,
      name: "Ana Lima",
      email: "ana@company.example",
      role: Role.EMPLOYEE,
    })
    let signedIn = false

    mockApi.use(
      http.get("*/api/v1/auth/me", () =>
        signedIn ? HttpResponse.json(employee) : unauthenticatedResponse(),
      ),
      getSignInMockHandler(() => {
        signedIn = true
        return employee
      }),
    )

    const { router } = renderApp("/sign-in?redirect=https://evil.example/phish")

    await user.type(
      await screen.findByLabelText("Email"),
      "ana@company.example",
    )
    await user.type(screen.getByLabelText("Password"), "correct-horse-battery")
    await user.click(screen.getByRole("button", { name: /Sign in/ }))

    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/")
    })
    expect(
      await screen.findByRole("heading", { name: /how can we help\?/i }),
    ).toBeInTheDocument()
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
