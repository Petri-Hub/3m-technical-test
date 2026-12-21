import { Link, Outlet } from "@tanstack/react-router"
import { UserMenu } from "@/features/auth/components/UserMenu"
import { useSession } from "@/features/auth/hooks/useSession"
import { useLiveTicketUpdates } from "@/features/tickets/hooks/useLiveTicketUpdates"
import { MobileNavigation } from "./layouts/MobileNavigation"
import { ThemeToggle } from "./layouts/ThemeToggle"
import { navigationItemsFor } from "./navigation"
import { BrandMark } from "@/shared/ui/brand-mark"

export function AppLayout() {
  useLiveTicketUpdates()

  const session = useSession()
  const navigation = navigationItemsFor(session.user?.role)
  const hasNavigation = navigation.length > 0

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-brand/40 bg-background/95 backdrop-blur-xs">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex h-full items-center gap-2 sm:gap-8">
            {hasNavigation && <MobileNavigation items={navigation} />}

            <Link
              to="/"
              className="flex min-h-11 items-center gap-2.5 font-mono text-xs font-semibold tracking-[0.18em] text-foreground uppercase sm:min-h-0 focus-ring"
            >
              <BrandMark className="size-4" />
              <span>Helpdesk</span>
            </Link>

            {hasNavigation && (
              <nav
                aria-label="Primary navigation"
                className="hidden h-full items-stretch sm:flex"
              >
                {navigation.map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    className="focus-ring relative flex items-center px-1 font-mono text-xs tracking-wider text-muted-foreground uppercase transition-colors after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 hover:text-foreground data-[status=active]:text-foreground data-[status=active]:after:bg-brand"
                  >
                    {item.label}
                  </Link>
                ))}
              </nav>
            )}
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
