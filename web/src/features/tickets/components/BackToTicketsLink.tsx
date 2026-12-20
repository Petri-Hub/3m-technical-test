import { Link } from "@tanstack/react-router"

export function BackToTicketsLink() {
  return (
    <div>
      <Link
        to="/tickets"
        className="focus-ring inline-flex min-h-11 items-center font-mono text-xs tracking-wider text-muted-foreground uppercase transition-colors hover:text-foreground sm:min-h-0"
      >
        ← Back to tickets
      </Link>
    </div>
  )
}
