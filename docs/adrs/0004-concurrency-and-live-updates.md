# ADR-0004: Optimistic concurrency and live updates over SSE

- Status: Accepted
- Date: 2026-12-19

## Context

Several agents watch the same ticket list. Two of them can claim the same ticket at the same moment, or act on data that changed seconds ago. A double claim wastes agent time and confuses the employee. Server-Sent Events and a claim endpoint that rejects a second claimant were proposed.

## Decision

**The database decides who wins, through optimistic concurrency.** Every ticket has an integer `version`. Every change sends the version it was based on, and the update runs as `UPDATE … WHERE id = :id AND version = :expected`, bumping the version. If no row matches, the API answers `409 Conflict` with the ticket's current state: who changed it, and when.

A claim is the `OPEN → IN_PROGRESS` transition ([ADR-0003](0003-ticket-workflow-and-history.md)). When two agents claim at once, both send version 3: the first moves the ticket to version 4 and the second gets a 409 naming who took it. Reassigning a ticket later uses the same check, so one mechanism covers every write.

**Live updates travel over SSE.** `GET /events` streams events after each commit through an in-memory broker:

- Each event carries ids only (`type`, `ticket_id`, `version`), never ticket data. The client invalidates the matching TanStack Query caches and refetches through the normal endpoints, so authorization lives in one place.
- A connection only receives events its user may see: support users get all tickets, employees get only their own.
- A comment line goes out every 15 seconds as a keep-alive. On reconnect the client refetches its ticket queries instead of replaying missed events.

**The client updates status optimistically**, shows the new state at once, and rolls back when the server answers 409, naming who won. Queries retry network errors with backoff. Mutations and 4xx responses are never retried automatically.

## Consequences

- \+ Correctness doesn't depend on the stream. The stream only makes data fresher, so a dropped connection costs freshness, never consistency.
- \+ No locks to hold or expire. SQLite serializes writes, so the conditional update is atomic.
- − The broker lives in memory, so this needs a single instance ([ADR-0002](0002-sqlite-single-instance.md)).
- − The client handles conflicts explicitly, which is the price of optimistic UI.

## Alternatives

- **WebSockets:** two-way, which this app doesn't need, plus a protocol upgrade and more moving parts. SSE is plain HTTP and reconnects on its own.
- **Polling:** the simplest option, but data stays stale for up to the polling interval. We keep refetch-on-window-focus as a cheap safety net.
- **Pessimistic locks**, where a ticket is locked while an agent has it open: abandoned locks need timeouts and cleanup.
