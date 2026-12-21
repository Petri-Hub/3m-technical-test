import { Link } from "@tanstack/react-router"
import type { BackLinkTarget } from "../model/backLink"

interface BackLinkProps {
  target: BackLinkTarget
}

export function BackLink({ target }: BackLinkProps) {
  return (
    <div>
      <Link
        to={target.to}
        className="focus-ring inline-flex min-h-11 items-center font-mono text-xs tracking-wider text-muted-foreground uppercase transition-colors hover:text-foreground sm:min-h-0"
      >
        ← {target.label}
      </Link>
    </div>
  )
}
