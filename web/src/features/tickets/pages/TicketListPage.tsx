export function TicketListPage() {
  return (
    <section className="space-y-6">
      <div className="-mx-4 -mt-8 border-b border-border bg-[image:var(--glow)] px-4 pt-8 pb-6 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <p className="font-mono text-xs tracking-widest text-muted-foreground uppercase">
          Support queue
        </p>
        <h1 className="mt-2 text-3xl font-light tracking-tight text-foreground">
          Tickets
        </h1>
      </div>

      <div className="border border-border bg-card px-6 py-12 text-center">
        <p className="text-sm text-foreground">No tickets to display yet.</p>
        <p className="mt-2 font-mono text-xs tracking-wider text-muted-foreground uppercase">
          Queue and ticket workflows will appear here once connected to the API.
        </p>
      </div>
    </section>
  )
}
