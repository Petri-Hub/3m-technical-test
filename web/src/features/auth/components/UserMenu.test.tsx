import { RouterProvider, createMemoryHistory } from "@tanstack/react-router"
import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { HttpResponse, http } from "msw"
import { describe, expect, it } from "vitest"
import { getGetCurrentUserQueryKey } from "@/api/endpoints/auth/auth"
import {
  getGetCurrentUserMockHandler,
  getGetCurrentUserResponseMock,
  getSignOutMockHandler,
} from "@/api/endpoints/auth/auth.msw"
import { Role } from "@/api/model"
import { AppProviders, createQueryClient } from "@/app/providers"
import { createAppRouter } from "@/app/router"
import { mockApi } from "@/test/mock-api"

describe("Top bar user menu", () => {
  it("displays the signed-in user name and role in the top bar", async () => {
    const agent = getGetCurrentUserResponseMock({
      id: 7,
      name: "Jo Silva",
      email: "jo@company.example",
      role: Role.SUPPORT,
    })
    mockApi.use(getGetCurrentUserMockHandler(agent))

    renderApp("/tickets")

    const header = await screen.findByRole("banner")
    const menuTrigger = within(header).getByRole("button", {
      name: /Jo Silva/,
    })

    expect(menuTrigger).toHaveTextContent("Jo Silva")
    expect(menuTrigger).toHaveTextContent("Support agent")
  })

  it("clears the session and navigates to sign in when signing out", async () => {
    const user = userEvent.setup()
    const employee = getGetCurrentUserResponseMock({
      id: 4,
      name: "Ana Lima",
      email: "ana@company.example",
      role: Role.EMPLOYEE,
    })
    let signedIn = true
    let signOutCalls = 0

    mockApi.use(
      http.get("*/api/v1/auth/me", () =>
        signedIn ? HttpResponse.json(employee) : unauthenticatedResponse(),
      ),
      getSignOutMockHandler(() => {
        signOutCalls += 1
        signedIn = false
      }),
    )

    const { router, queryClient } = renderApp("/tickets")

    const menuTrigger = await screen.findByRole("button", {
      name: /Ana Lima/,
    })
    await user.click(menuTrigger)

    const signOutItem = await screen.findByRole("menuitem", {
      name: "Sign out",
    })
    await user.click(signOutItem)

    expect(
      await screen.findByRole("heading", { name: "Sign in" }),
    ).toBeInTheDocument()
    expect(signOutCalls).toBe(1)
    expect(router.state.location.pathname).toBe("/sign-in")
    expect(
      queryClient.getQueryData(getGetCurrentUserQueryKey()),
    ).toBeUndefined()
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
