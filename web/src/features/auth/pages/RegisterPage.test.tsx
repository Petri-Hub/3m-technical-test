import { RouterProvider, createMemoryHistory } from "@tanstack/react-router"
import { render, screen, within } from "@testing-library/react"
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

const VALID_PASSWORD = "Correct-Horse-9"

describe("Registration page", () => {
  it("updates the live password checklist while typing and lands on the welcome screen after registering", async () => {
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

    const { router } = renderApp("/register?redirect=/tickets?page=2")

    expect(
      await screen.findByRole("heading", { name: "Create an account" }),
    ).toBeInTheDocument()

    const passwordInput = screen.getByLabelText("Password")
    const describedById = passwordInput.getAttribute("aria-describedby")
    expect(describedById).toBe("register-password-requirements")

    const checklist = screen.getByRole("list")
    expect(checklist).toHaveAttribute("id", "register-password-requirements")
    expect(checklist).toHaveAttribute("aria-live", "polite")

    expectRequirementState(checklist, "12–128 characters", false)
    expectRequirementState(checklist, "An uppercase letter", false)
    expectRequirementState(checklist, "A lowercase letter", false)
    expectRequirementState(checklist, "A number", false)
    expectRequirementState(checklist, "A special character", false)

    await user.type(screen.getByLabelText("Name"), "Marina Costa")
    await user.type(screen.getByLabelText("Email"), "marina@company.example")
    await user.type(passwordInput, "abc")

    expectRequirementState(checklist, "A lowercase letter", true)
    expectRequirementState(checklist, "An uppercase letter", false)

    await user.clear(passwordInput)
    await user.type(passwordInput, VALID_PASSWORD)

    expectRequirementState(checklist, "12–128 characters", true)
    expectRequirementState(checklist, "An uppercase letter", true)
    expectRequirementState(checklist, "A lowercase letter", true)
    expectRequirementState(checklist, "A number", true)
    expectRequirementState(checklist, "A special character", true)

    await user.click(screen.getByRole("button", { name: /Create account/ }))

    expect(
      await screen.findByRole("heading", { name: "Welcome, Marina" }),
    ).toBeInTheDocument()
    expect(submittedBody).toEqual({
      name: "Marina Costa",
      email: "marina@company.example",
      password: VALID_PASSWORD,
    })
    expect(router.state.location.pathname).toBe("/welcome")
    expect(router.state.location.searchStr).toContain(
      encodeURIComponent("/tickets?page=2"),
    )
  })

  it("blocks passwords that fail the policy before calling the API", async () => {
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
    await user.type(screen.getByLabelText("Password"), "alllowercase12")
    await user.click(screen.getByRole("button", { name: /Create account/ }))

    expect(await screen.findByLabelText("Password")).toHaveAttribute(
      "aria-invalid",
      "true",
    )
    expect(
      screen.getByText("Add an uppercase letter and a special character"),
    ).toBeInTheDocument()
    expect(registerCalls).toBe(0)
  })

  it("maps 422 field validation errors from the API onto the form", async () => {
    const user = userEvent.setup()

    mockApi.use(
      http.get("*/api/v1/auth/me", () => unauthenticatedResponse()),
      http.post("*/api/v1/auth/register", () =>
        HttpResponse.json(
          {
            type: "/problems/validation-error",
            title: "Validation error",
            status: 422,
            errors: [
              {
                field: "password",
                message: "Add an uppercase letter and a special character",
              },
            ],
          },
          {
            status: 422,
            headers: { "Content-Type": "application/problem+json" },
          },
        ),
      ),
    )

    renderApp("/register")

    await user.type(await screen.findByLabelText("Name"), "Marina Costa")
    await user.type(screen.getByLabelText("Email"), "marina@company.example")
    await user.type(screen.getByLabelText("Password"), VALID_PASSWORD)
    await user.click(screen.getByRole("button", { name: /Create account/ }))

    expect(
      await screen.findByText(
        "Add an uppercase letter and a special character",
      ),
    ).toBeInTheDocument()
    expect(screen.getByLabelText("Password")).toHaveAttribute(
      "aria-invalid",
      "true",
    )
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
    await user.type(screen.getByLabelText("Password"), VALID_PASSWORD)
    await user.click(screen.getByRole("button", { name: /Create account/ }))

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "An account with this email address already exists.",
    )
  })
})

function expectRequirementState(
  checklist: HTMLElement,
  label: string,
  met: boolean,
) {
  const item = within(checklist).getByText(label).closest("li")

  expect(item).toHaveAttribute("data-met", String(met))
}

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
