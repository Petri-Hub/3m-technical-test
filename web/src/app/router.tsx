import {
  Link,
  createRootRoute,
  createRoute,
  createRouter,
  redirect,
  type RouterHistory,
} from "@tanstack/react-router"
import { TicketListPage } from "@/features/tickets/pages/TicketListPage"
import { Button } from "@/shared/ui/button"
import { AppLayout } from "./layout"

function NotFoundPage() {
  return (
    <section className="mx-auto max-w-lg border border-border bg-card p-8">
      <p className="font-mono text-xs tracking-widest text-muted-foreground uppercase">
        404 · Not found
      </p>
      <h1 className="mt-2 text-2xl font-light tracking-tight text-foreground">
        Page not found
      </h1>
      <p className="mt-3 text-sm text-muted-foreground">
        The address you requested does not match any view in Helpdesk.
      </p>
      <div className="mt-6">
        <Button asChild className="min-h-11 sm:min-h-8">
          <Link to="/tickets">Back to tickets →</Link>
        </Button>
      </div>
    </section>
  )
}

const rootRoute = createRootRoute({
  component: AppLayout,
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

const ticketsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/tickets",
  component: TicketListPage,
})

const routeTree = rootRoute.addChildren([indexRoute, ticketsRoute])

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
