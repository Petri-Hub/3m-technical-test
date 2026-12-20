import { Link } from "@tanstack/react-router"
import { Button } from "@/shared/ui/button"

export function NotFoundPage() {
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
