import { Link, Outlet } from "@tanstack/react-router"
import { UserMenu } from "@/features/auth/components/UserMenu"
import { useLiveTicketUpdates } from "@/features/tickets/hooks/useLiveTicketUpdates"
import { MobileNavigation } from "./layouts/MobileNavigation"
import { ThemeToggle } from "./layouts/ThemeToggle"
import { navigationItems } from "./navigation"

export function AppLayout() {
  useLiveTicketUpdates()

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-brand/40 bg-background/95 backdrop-blur-xs">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex h-full items-center gap-2 sm:gap-8">
            <MobileNavigation />

            <Link
              to="/tickets"
              className="flex min-h-11 items-center gap-2.5 font-mono text-xs font-semibold tracking-[0.18em] text-foreground uppercase sm:min-h-0 focus-ring"
            >
              <span className="size-2.5 shrink-0 bg-brand" aria-hidden="true" />
              <span>Helpdesk</span>
            </Link>

            <nav
              aria-label="Primary navigation"
              className="hidden h-full items-stretch sm:flex"
            >
              {navigationItems.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  className="focus-ring relative flex items-center px-1 font-mono text-xs tracking-wider text-muted-foreground uppercase transition-colors after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 hover:text-foreground data-[status=active]:text-foreground data-[status=active]:after:bg-brand"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <UserMenu />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <Outlet />
      </main>
    </div>
  )
}
