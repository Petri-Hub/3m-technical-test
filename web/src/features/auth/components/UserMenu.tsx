import { ChevronDownIcon, LogOutIcon } from "lucide-react"
import { Button } from "@/shared/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/dropdown-menu"
import { useSession } from "../hooks/useSession"
import { useSignOutSession } from "../hooks/useSignOutSession"
import { roleLabels } from "../model/roles"

export function UserMenu() {
  const session = useSession()
  const signOutMutation = useSignOutSession()

  if (session.user === null) {
    return null
  }

  const roleLabel = roleLabels[session.user.role]

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          className="min-h-11 max-w-40 gap-2 px-3 sm:min-h-9 sm:max-w-72"
        >
          <span className="truncate">{session.user.name}</span>
          <span
            className="hidden text-muted-foreground sm:inline"
            aria-hidden="true"
          >
            ·
          </span>
          <span className="hidden shrink-0 text-muted-foreground sm:inline">
            {roleLabel}
          </span>
          <ChevronDownIcon className="size-3.5 shrink-0" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="min-w-56">
        <DropdownMenuLabel className="space-y-0.5 font-normal">
          <p className="truncate text-sm font-medium text-foreground">
            {session.user.name}
          </p>
          <p className="truncate text-xs text-muted-foreground">
            {session.user.email}
          </p>
          <p className="pt-1 font-mono text-[11px] tracking-wider text-muted-foreground uppercase">
            {roleLabel}
          </p>
        </DropdownMenuLabel>

        <DropdownMenuSeparator />

        <DropdownMenuItem
          className="min-h-11 font-mono tracking-wider uppercase sm:min-h-8"
          disabled={signOutMutation.isPending}
          onSelect={() => {
            signOutMutation.mutate()
          }}
        >
          <LogOutIcon aria-hidden="true" />
          <span>
            {signOutMutation.isPending ? "Signing out..." : "Sign out"}
          </span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
