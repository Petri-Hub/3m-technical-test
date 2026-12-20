import type { ReactNode } from "react"
import { BrandPanel } from "./BrandPanel"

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
