import { useState } from "react"
import { Link, Outlet } from "@tanstack/react-router"
import { MenuIcon, MonitorIcon, MoonIcon, SunIcon } from "lucide-react"
import { Button } from "@/shared/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/shared/ui/dropdown-menu"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/shared/ui/sheet"
import { useTheme, type ThemePreference } from "./providers"

const navigationItems = [{ label: "Tickets", to: "/tickets" as const }]

function isThemePreference(value: string): value is ThemePreference {
  return value === "light" || value === "dark" || value === "system"
}

function ThemeToggle() {
  const { preference, resolvedTheme, setPreference } = useTheme()

  function handleSelect(value: string) {
    if (isThemePreference(value)) {
      setPreference(value)
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="size-11 sm:size-9"
          aria-label="Theme"
        >
          {resolvedTheme === "dark" ? (
            <MoonIcon aria-hidden="true" />
          ) : (
            <SunIcon aria-hidden="true" />
          )}
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end">
        <DropdownMenuRadioGroup value={preference} onValueChange={handleSelect}>
          <DropdownMenuRadioItem value="light" className="min-h-11 sm:min-h-8">
            <SunIcon aria-hidden="true" />
            <span>Light</span>
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="dark" className="min-h-11 sm:min-h-8">
            <MoonIcon aria-hidden="true" />
            <span>Dark</span>
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="system" className="min-h-11 sm:min-h-8">
            <MonitorIcon aria-hidden="true" />
            <span>System</span>
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function MobileNavigation() {
  const [open, setOpen] = useState(false)

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="size-11 sm:hidden"
          aria-label="Open menu"
        >
          <MenuIcon aria-hidden="true" />
        </Button>
      </SheetTrigger>

      <SheetContent side="left" className="w-72 border-r border-border p-0">
        <SheetHeader className="border-b border-brand px-4 py-4">
          <SheetTitle className="flex items-center gap-2.5 font-mono text-xs font-semibold tracking-[0.18em] uppercase">
            <span className="size-2.5 shrink-0 bg-brand" aria-hidden="true" />
            <span>Helpdesk</span>
          </SheetTitle>
          <SheetDescription className="sr-only">
            Primary navigation
          </SheetDescription>
        </SheetHeader>

        <nav aria-label="Mobile navigation" className="flex flex-col p-2">
          {navigationItems.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => {
                setOpen(false)
              }}
              className="flex min-h-11 items-center border-l-2 border-transparent px-3 font-mono text-xs tracking-wider text-muted-foreground uppercase transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none"
              activeProps={{
                className:
                  "flex min-h-11 items-center border-l-2 border-brand bg-muted/60 px-3 font-mono text-xs tracking-wider text-foreground uppercase transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none",
              }}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </SheetContent>
    </Sheet>
  )
}

export function AppLayout() {
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-brand/40 bg-background/95 backdrop-blur-xs">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex h-full items-center gap-2 sm:gap-8">
            <MobileNavigation />

            <Link
              to="/tickets"
              className="flex min-h-11 items-center gap-2.5 font-mono text-xs font-semibold tracking-[0.18em] text-foreground uppercase focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none sm:min-h-0"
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
                  className="relative flex items-center px-1 font-mono text-xs tracking-wider text-muted-foreground uppercase transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none"
                  activeProps={{
                    className:
                      "relative flex items-center px-1 font-mono text-xs tracking-wider text-foreground uppercase transition-colors after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-brand focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none",
                  }}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>

          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <Outlet />
      </main>
    </div>
  )
}
