import {
  createRootRoute,
  createRoute,
  createRouter,
  stripSearchParams,
  type RouterHistory,
} from "@tanstack/react-router"
import { authRedirectSearch } from "@/features/auth/model/redirect"
import { RegisterPage } from "@/features/auth/pages/RegisterPage"
import { SignInPage } from "@/features/auth/pages/SignInPage"
import { WelcomePage } from "@/features/auth/pages/WelcomePage"
import {
  ticketListSearchDefaults,
  ticketListSearchSchema,
} from "@/features/tickets/model/search"
import {
  homeSearchDefaults,
  homeSearchSchema,
} from "@/features/tickets/model/homeSearch"
import { NewTicketPage } from "@/features/tickets/pages/NewTicketPage"
import { TicketDetailPage } from "@/features/tickets/pages/TicketDetailPage"
import { TicketListPage } from "@/features/tickets/pages/TicketListPage"
import { HomeByRole } from "./layouts/HomeByRole"
import { RootLayout } from "./layouts/RootLayout"
import { NotFoundPage } from "./NotFoundPage"

const rootRoute = createRootRoute({
  component: RootLayout,
  notFoundComponent: NotFoundPage,
})

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  validateSearch: homeSearchSchema,
  search: {
    middlewares: [stripSearchParams(homeSearchDefaults)],
  },
  component: HomeByRole,
})

const signInRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/sign-in",
  validateSearch: authRedirectSearch,
  component: SignInPage,
})

const registerRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/register",
  validateSearch: authRedirectSearch,
  component: RegisterPage,
})

const welcomeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/welcome",
  validateSearch: authRedirectSearch,
  component: WelcomePage,
})

const ticketsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/tickets",
  validateSearch: ticketListSearchSchema,
  search: {
    middlewares: [stripSearchParams(ticketListSearchDefaults)],
  },
  component: TicketListPage,
})

const newTicketRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/tickets/new",
  component: NewTicketPage,
})

const ticketDetailRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/tickets/$ticketId",
  component: TicketDetailPage,
})

const routeTree = rootRoute.addChildren([
  indexRoute,
  signInRoute,
  registerRoute,
  welcomeRoute,
  ticketsRoute,
  newTicketRoute,
  ticketDetailRoute,
])

export function createAppRouter(history?: RouterHistory) {
  return createRouter({
    routeTree,
    history,
    defaultNotFoundComponent: NotFoundPage,
  })
}

export const router = createAppRouter()

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router
  }
}
