export function BrandPanel() {
  return (
    <aside
      aria-label="Helpdesk"
      className="bg-auth-grid relative flex flex-col justify-between border-b border-border bg-card px-6 py-6 lg:order-last lg:border-b-0 lg:border-l lg:p-14"
    >
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 font-mono text-xs font-semibold tracking-[0.18em] text-foreground uppercase">
          <span className="size-2.5 shrink-0 bg-brand" aria-hidden="true" />
          <span>Helpdesk</span>
        </div>

        <span className="font-mono text-xs tracking-wider text-muted-foreground uppercase">
          Support portal
        </span>
      </div>

      <div className="hidden lg:block">
        <div className="flex items-center gap-4">
          <span className="size-4 shrink-0 bg-brand" aria-hidden="true" />
          <p className="text-5xl font-light tracking-tight text-foreground">
            Helpdesk
          </p>
        </div>

        <p className="mt-4 max-w-md text-sm leading-relaxed text-muted-foreground">
          Internal ticket portal for submitting requests, tracking status
          changes, and resolving issues across teams.
        </p>
      </div>

      <div className="hidden border-t border-border pt-4 font-mono text-xs tracking-wider text-muted-foreground uppercase lg:flex lg:items-center lg:justify-between">
        <span>Open → In progress → Resolved → Closed</span>
        <span>IT · Facilities · HR · Other</span>
      </div>
    </aside>
  )
}
