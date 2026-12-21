import { RouterProvider, createMemoryHistory } from "@tanstack/react-router"
import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it } from "vitest"
import {
  getGetCurrentUserMockHandler,
  getGetCurrentUserResponseMock,
} from "@/api/endpoints/auth/auth.msw"
import { Role } from "@/api/model"
import { mockApi } from "@/test/mock-api"
import { AppProviders, createQueryClient } from "./providers"
import { createAppRouter } from "./router"

describe("Helpdesk shell", () => {
  beforeEach(() => {
    mockApi.use(
      getGetCurrentUserMockHandler(
        getGetCurrentUserResponseMock({ role: Role.SUPPORT }),
      ),
    )
  })

  it("shows the wordmark and primary navigation", async () => {
    renderApp("/tickets")

    const header = await screen.findByRole("banner")
    expect(
      within(header).getByRole("link", { name: "Helpdesk" }),
    ).toHaveAttribute("href", "/")

    const primaryNav = within(header).getByRole("navigation", {
      name: "Primary navigation",
    })
    expect(
      within(primaryNav).getByRole("link", { name: "Tickets" }),
    ).toBeInTheDocument()
  })

  it("switches to dark mode from the theme toggle and remembers it", async () => {
    const user = userEvent.setup()
    const { unmount } = renderApp("/tickets")

    const themeButton = await screen.findByRole("button", { name: "Theme" })
    await user.click(themeButton)

    const darkOption = await screen.findByRole("menuitemradio", {
      name: "Dark",
    })
    await user.click(darkOption)

    expect(document.documentElement.classList.contains("dark")).toBe(true)
    expect(window.localStorage.getItem("helpdesk-theme")).toBe("dark")

    unmount()
    document.documentElement.classList.remove("dark")

    renderApp("/tickets")
    await screen.findByRole("heading", { name: "Tickets" })

    expect(document.documentElement.classList.contains("dark")).toBe(true)
  })

  it("opens the mobile menu sheet and displays navigation links for support agents", async () => {
    const user = userEvent.setup()
    mockApi.use(
      getGetCurrentUserMockHandler(
        getGetCurrentUserResponseMock({ role: Role.SUPPORT }),
      ),
    )
    renderApp("/tickets")

    const menuButton = await screen.findByRole("button", { name: "Open menu" })
    await user.click(menuButton)

    const dialog = await screen.findByRole("dialog")
    const mobileNav = within(dialog).getByRole("navigation", {
      name: "Mobile navigation",
    })
    expect(
      within(mobileNav).getByRole("link", { name: "Tickets" }),
    ).toBeInTheDocument()
  })

  it("hides the ticket queue navigation from employees", async () => {
    mockApi.use(
      getGetCurrentUserMockHandler(
        getGetCurrentUserResponseMock({ role: Role.EMPLOYEE }),
      ),
    )
    renderApp("/")

    await screen.findByRole("heading", { name: /how can we help\?/i })
    expect(
      screen.queryByRole("navigation", { name: "Primary navigation" }),
    ).toBeNull()
    expect(screen.queryByRole("button", { name: "Open menu" })).toBeNull()
  })

  it("redirects support agents from the root path to the tickets page", async () => {
    mockApi.use(
      getGetCurrentUserMockHandler(
        getGetCurrentUserResponseMock({ role: Role.SUPPORT }),
      ),
    )

    renderApp("/")

    expect(
      await screen.findByRole("heading", { name: "Tickets" }),
    ).toBeInTheDocument()
    expect(screen.getByRole("link", { name: /New ticket/ })).toBeInTheDocument()
  })

  it("shows the not-found page for an unknown path", async () => {
    renderApp("/does-not-exist")

    expect(
      await screen.findByRole("heading", { name: "Page not found" }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole("link", { name: /Back to tickets/ }),
    ).toBeInTheDocument()
  })
})

function renderApp(initialPath = "/tickets") {
  const history = createMemoryHistory({ initialEntries: [initialPath] })
  const router = createAppRouter(history)
  const queryClient = createQueryClient()

  return render(
    <AppProviders queryClient={queryClient}>
      <RouterProvider router={router} />
    </AppProviders>,
  )
}
