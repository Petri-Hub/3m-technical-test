export function SessionCheckFallback() {
  return (
    <div
      role="status"
      aria-label="Checking session"
      className="flex min-h-dvh items-center justify-center bg-background text-muted-foreground"
    >
      <span className="font-mono text-xs tracking-[0.18em] uppercase">
        Loading...
      </span>
    </div>
  )
}
