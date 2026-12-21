import { useState } from "react"
import { Link } from "@tanstack/react-router"
import { MenuIcon } from "lucide-react"
import { Button } from "@/shared/ui/button"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/shared/ui/sheet"
import type { NavigationItem } from "../navigation"
import { BrandMark } from "@/shared/ui/brand-mark"

interface MobileNavigationProps {
  items: readonly NavigationItem[]
}

export function MobileNavigation({ items }: MobileNavigationProps) {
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
            <BrandMark className="size-4" />
            <span>Helpdesk</span>
          </SheetTitle>
          <SheetDescription className="sr-only">
            Primary navigation
          </SheetDescription>
        </SheetHeader>

        <nav aria-label="Mobile navigation" className="flex flex-col p-2">
          {items.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => {
                setOpen(false)
              }}
              className="focus-ring flex min-h-11 items-center border-l-2 border-transparent px-3 font-mono text-xs tracking-wider text-muted-foreground uppercase transition-colors hover:bg-muted hover:text-foreground data-[status=active]:border-brand data-[status=active]:bg-muted/60 data-[status=active]:text-foreground"
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </SheetContent>
    </Sheet>
  )
}
