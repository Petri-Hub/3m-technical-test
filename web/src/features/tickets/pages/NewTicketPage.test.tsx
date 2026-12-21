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
  it("creates a ticket from the composer and opens its page", async () => {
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
      await screen.findByLabelText("What's wrong?"),
      "Projector in room 3B blinks amber{enter}Power light blinks after the wall switch.",
    )

    await user.click(screen.getByLabelText("Category"))
    await user.click(await screen.findByRole("option", { name: "Facilities" }))

    await user.click(screen.getByLabelText("Priority"))
    await user.click(await screen.findByRole("option", { name: "High" }))

    await user.click(screen.getByRole("button", { name: /Send/ }))

    expect(
      await screen.findByRole("heading", {
        name: "Projector in room 3B blinks amber",
      }),
    ).toBeInTheDocument()
    expect(history.location.pathname).toBe("/tickets/1088")
    expect(receivedBody).toEqual({
      title: "Projector in room 3B blinks amber",
      description:
        "Projector in room 3B blinks amber\nPower light blinks after the wall switch.",
      category: Category.FACILITIES,
      priority: Priority.HIGH,
    })
  })

  it("shows the API's field errors on the composer", async () => {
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

    await user.type(
      await screen.findByLabelText("What's wrong?"),
      "Valid length title{enter}Detailed description of the problem.",
    )
    await user.click(screen.getByRole("button", { name: /Send/ }))

    await waitFor(() => {
      expect(screen.getByText("Title must not be blank.")).toBeInTheDocument()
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
