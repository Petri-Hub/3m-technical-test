import type { ReactNode } from "react"

interface AuthShellProps {
  readonly eyebrow: string
  readonly title: string
  readonly description: string
  readonly footer: ReactNode
  readonly children: ReactNode
}

export function AuthShell({
  eyebrow,
  title,
  description,
  footer,
  children,
}: AuthShellProps) {
  return (
    <div className="grid min-h-dvh grid-cols-1 grid-rows-[auto_1fr] bg-background text-foreground lg:grid-cols-2 lg:grid-rows-1">
      <BrandPanel />

      <main className="flex flex-col justify-center px-6 py-10 sm:px-10 lg:order-first lg:px-16 lg:py-14">
        <div className="mx-auto w-full max-w-sm">
          <p className="font-mono text-xs tracking-[0.18em] text-muted-foreground uppercase">
            {eyebrow}
          </p>

          <h1 className="mt-2 text-2xl font-light tracking-tight text-foreground sm:text-3xl">
            {title}
          </h1>

          <p className="mt-2 text-sm text-muted-foreground">{description}</p>

          <div className="mt-8">{children}</div>

          <div className="mt-8 border-t border-border pt-6 text-sm text-muted-foreground">
            {footer}
          </div>
        </div>
      </main>
    </div>
  )
}

function BrandPanel() {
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
