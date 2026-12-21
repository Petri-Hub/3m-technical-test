import { RouterProvider, createMemoryHistory } from "@tanstack/react-router"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { HttpResponse, http } from "msw"
import { describe, expect, it } from "vitest"
import {
  getGetCurrentUserResponseMock,
  getRegisterMockHandler,
} from "@/api/endpoints/auth/auth.msw"
import { Role } from "@/api/model"
import { AppProviders, createQueryClient } from "@/app/providers"
import { createAppRouter } from "@/app/router"
import { mockApi } from "@/test/mock-api"

describe("Registration page", () => {
  it("shows the password length hint and signs in on successful registration", async () => {
    const user = userEvent.setup()
    const createdUser = getGetCurrentUserResponseMock({
      id: 12,
      name: "Marina Costa",
      email: "marina@company.example",
      role: Role.EMPLOYEE,
    })
    let signedIn = false
    let submittedBody: unknown

    mockApi.use(
      http.get("*/api/v1/auth/me", () =>
        signedIn ? HttpResponse.json(createdUser) : unauthenticatedResponse(),
      ),
      getRegisterMockHandler(async ({ request }) => {
        submittedBody = await request.json()
        signedIn = true
        return createdUser
      }),
    )

    const { router } = renderApp("/register")

    expect(
      await screen.findByRole("heading", { name: "Create an account" }),
    ).toBeInTheDocument()
    expect(screen.getByText("12–128 characters")).toBeInTheDocument()

    await user.type(screen.getByLabelText("Name"), "Marina Costa")
    await user.type(screen.getByLabelText("Email"), "marina@company.example")
    await user.type(
      screen.getByLabelText("Password"),
      "a-strong-twelve-plus-passphrase",
    )
    await user.click(screen.getByRole("button", { name: /Create account/ }))

    expect(
      await screen.findByRole("heading", { name: "How can we help?" }),
    ).toBeInTheDocument()
    expect(submittedBody).toEqual({
      name: "Marina Costa",
      email: "marina@company.example",
      password: "a-strong-twelve-plus-passphrase",
    })
    expect(router.state.location.pathname).toBe("/")
    expect(
      screen.getByRole("button", { name: /Marina Costa/ }),
    ).toBeInTheDocument()
  })

  it("blocks passwords shorter than 12 characters before calling the API", async () => {
    const user = userEvent.setup()
    let registerCalls = 0

    mockApi.use(
      http.get("*/api/v1/auth/me", () => unauthenticatedResponse()),
      getRegisterMockHandler(() => {
        registerCalls += 1
        return getGetCurrentUserResponseMock()
      }),
    )

    renderApp("/register")

    await user.type(await screen.findByLabelText("Name"), "Marina Costa")
    await user.type(screen.getByLabelText("Email"), "marina@company.example")
    await user.type(screen.getByLabelText("Password"), "too-short")
    await user.click(screen.getByRole("button", { name: /Create account/ }))

    expect(await screen.findByLabelText("Password")).toHaveAttribute(
      "aria-invalid",
      "true",
    )
    expect(registerCalls).toBe(0)
  })

  it("shows the API error below the form when the email is already taken", async () => {
    const user = userEvent.setup()

    mockApi.use(
      http.get("*/api/v1/auth/me", () => unauthenticatedResponse()),
      http.post("*/api/v1/auth/register", () =>
        HttpResponse.json(
          {
            type: "/problems/email-taken",
            title: "Email already in use",
            status: 409,
            detail: "An account with this email address already exists.",
          },
          {
            status: 409,
            headers: { "Content-Type": "application/problem+json" },
          },
        ),
      ),
    )

    renderApp("/register")

    await user.type(await screen.findByLabelText("Name"), "Marina Costa")
    await user.type(screen.getByLabelText("Email"), "marina@company.example")
    await user.type(
      screen.getByLabelText("Password"),
      "a-strong-twelve-plus-passphrase",
    )
    await user.click(screen.getByRole("button", { name: /Create account/ }))

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "An account with this email address already exists.",
    )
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
