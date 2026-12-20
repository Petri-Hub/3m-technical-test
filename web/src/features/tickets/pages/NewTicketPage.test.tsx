import { RouterProvider, createMemoryHistory } from "@tanstack/react-router"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { HttpResponse, http } from "msw"
import { beforeAll, describe, expect, it } from "vitest"
import {
  getCreateTicketMockHandler,
  getCreateTicketResponseMock,
  getGetTicketMockHandler,
} from "@/api/endpoints/tickets/tickets.msw"
import { Category, Priority, type NewTicket } from "@/api/model"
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

describe("NewTicketPage", () => {
  it("validates title and description limits up front and updates character counters", async () => {
    const user = userEvent.setup()
    let submitted = false

    mockApi.use(
      getCreateTicketMockHandler(() => {
        submitted = true
        return getCreateTicketResponseMock({ id: 2001 })
      }),
    )

    renderNewTicketApp()

    const titleInput = await screen.findByLabelText("Title")
    const descriptionInput = screen.getByLabelText("Description")

    expect(screen.getByText("0 / 120")).toBeInTheDocument()
    expect(screen.getByText("0 / 5000")).toBeInTheDocument()

    await user.type(titleInput, "Hi")
    expect(screen.getByText("2 / 120")).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: /Create ticket/ }))

    expect(titleInput).toHaveAttribute("aria-invalid", "true")
    expect(descriptionInput).toHaveAttribute("aria-invalid", "true")
    expect(submitted).toBe(false)
  })

  it("submits a valid ticket and navigates to the new ticket page", async () => {
    const user = userEvent.setup()
    let receivedBody: NewTicket | null = null

    let createdTicket = getCreateTicketResponseMock({ id: 1088 })

    mockApi.use(
      getCreateTicketMockHandler(async ({ request }) => {
        receivedBody = await request.json()
        createdTicket = getCreateTicketResponseMock({
          id: 1088,
          title: receivedBody.title,
          description: receivedBody.description,
          category: receivedBody.category,
          priority: receivedBody.priority,
        })
        return createdTicket
      }),
      getGetTicketMockHandler(() => createdTicket),
    )

    const { history } = renderNewTicketApp()

    await user.type(
      await screen.findByLabelText("Title"),
      "Projector in room 3B blinks amber",
    )
    await user.type(
      screen.getByLabelText("Description"),
      "Power light blinks amber after pressing the wall switch.",
    )

    await user.click(screen.getByLabelText("Category"))
    await user.click(await screen.findByRole("option", { name: "Facilities" }))

    await user.click(screen.getByLabelText("Priority"))
    await user.click(await screen.findByRole("option", { name: "High" }))

    await user.click(screen.getByRole("button", { name: /Create ticket/ }))

    expect(
      await screen.findByRole("heading", {
        name: "Projector in room 3B blinks amber",
      }),
    ).toBeInTheDocument()
    expect(screen.getByText("Ticket #1088")).toBeInTheDocument()
    expect(history.location.pathname).toBe("/tickets/1088")
    expect(receivedBody).toEqual({
      title: "Projector in room 3B blinks amber",
      description: "Power light blinks amber after pressing the wall switch.",
      category: Category.FACILITIES,
      priority: Priority.HIGH,
    })
  })

  it("displays field and form errors returned by the API on submit", async () => {
    const user = userEvent.setup()

    mockApi.use(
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

    renderNewTicketApp()

    await user.type(await screen.findByLabelText("Title"), "Valid length title")
    await user.type(
      screen.getByLabelText("Description"),
      "Detailed description of the problem.",
    )
    await user.click(screen.getByRole("button", { name: /Create ticket/ }))

    await waitFor(() => {
      expect(screen.getByText("Title must not be blank.")).toBeInTheDocument()
      expect(
        screen.getByText("One or more fields are invalid."),
      ).toBeInTheDocument()
    })
  })
})

function renderNewTicketApp() {
  const history = createMemoryHistory({ initialEntries: ["/tickets/new"] })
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
