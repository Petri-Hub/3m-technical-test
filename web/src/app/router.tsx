import { useEffect } from "react"
import {
  createRootRoute,
  createRoute,
  createRouter,
  Navigate,
  Outlet,
  redirect,
  stripSearchParams,
  useLocation,
  useRouter,
  type RouterHistory,
} from "@tanstack/react-router"
import { useSession } from "@/features/auth/hooks/useSession"
import {
  authRedirectSearch,
  resolveSafeRedirect,
} from "@/features/auth/model/redirect"
import { RegisterPage } from "@/features/auth/pages/RegisterPage"
import { SignInPage } from "@/features/auth/pages/SignInPage"
import {
  ticketListSearchDefaults,
  ticketListSearchSchema,
} from "@/features/tickets/model/search"
import { NewTicketPage } from "@/features/tickets/pages/NewTicketPage"
import { TicketDetailPage } from "@/features/tickets/pages/TicketDetailPage"
import { TicketListPage } from "@/features/tickets/pages/TicketListPage"
import { AppLayout } from "./layout"
import { NotFoundPage } from "./NotFoundPage"

const PUBLIC_AUTH_PATHS = new Set(["/sign-in", "/register"])

const rootRoute = createRootRoute({
  component: RootLayout,
  notFoundComponent: NotFoundPage,
})

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  beforeLoad: () => {
    // eslint-disable-next-line @typescript-eslint/only-throw-error -- TanStack Router redirect() is designed to be thrown from beforeLoad
    throw redirect({ to: "/tickets" })
  },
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

function RootLayout() {
  const location = useLocation()

  if (PUBLIC_AUTH_PATHS.has(location.pathname)) {
    return <GuestOnlyLayout />
  }

  return <RequireSessionLayout />
}

function GuestOnlyLayout() {
  const location = useLocation()
  const { isPending, isAuthenticated } = useSession()

  if (isPending) {
    return <SessionCheckFallback />
  }

  if (isAuthenticated) {
    const destination = resolveSafeRedirect(readRedirectParam(location.search))

    return <RedirectToHref href={destination} />
  }

  return <Outlet />
}

function RequireSessionLayout() {
  const location = useLocation()
  const { isPending, isAuthenticated } = useSession()

  if (isPending) {
    return <SessionCheckFallback />
  }

  if (!isAuthenticated) {
    return (
      <Navigate to="/sign-in" search={{ redirect: location.href }} replace />
    )
  }

  return <AppLayout />
}

function RedirectToHref({ href }: { readonly href: string }) {
  const appRouter = useRouter()

  useEffect(() => {
    void appRouter.navigate({ href, replace: true })
  }, [appRouter, href])

  return <SessionCheckFallback />
}

function SessionCheckFallback() {
  return (
    <div
      role="status"
      aria-label="Checking session"
      className="flex min-h-dvh items-center justify-center bg-background text-muted-foreground"
    >
      <span className="font-mono text-xs tracking-[0.18em] uppercase">
        Loading...
      </span>
    </div>
  )
}

function readRedirectParam(search: unknown): string | undefined {
  if (
    typeof search !== "object" ||
    search === null ||
    !("redirect" in search)
  ) {
    return undefined
  }

  return typeof search.redirect === "string" ? search.redirect : undefined
}
