# ADR-0004: Optimistic concurrency and live updates over SSE

**Status:** ✅ Accepted · **Date:** 2026-12-19

## 🎯 In short

> Every ticket carries an integer `version` column so conflicting writes fail cleanly with `409 Conflict` naming who won the race. After each commit, the API broadcasts lightweight change ids over `GET /api/v1/events` (SSE on the main track) so connected clients refetch fresh state, falling back to refetch-on-window-focus if the stream drops.

## 🧭 Context

Multiple support agents monitor the same queue simultaneously. Two agents can click "Start work" on the same open ticket at the same second, or transition a ticket using stale state. Double claims waste support time and confuse reporters.

## ✅ Decision

```mermaid
sequenceDiagram
    participant A as Agent A (SPA)
    participant B as Agent B (SPA)
    participant API as FastAPI
    participant DB as SQLite (BEGIN IMMEDIATE)

    Note over A,B: Both view ticket #1042 at status=OPEN, version=1
    A->>API: POST /api/v1/tickets/1042/transitions (IN_PROGRESS, version=1)
    B->>API: POST /api/v1/tickets/1042/transitions (IN_PROGRESS, version=1)
    API->>DB: Agent A: UPDATE WHERE id=1042 AND version=1
    DB-->>API: 1 row updated (version=2, assignee=Agent A) + COMMIT
    API-->>A: 200 OK (ticket at version=2)
    API->>DB: Agent B: UPDATE WHERE id=1042 AND version=1
    DB-->>API: 0 rows updated + ROLLBACK
    API-->>B: 409 Conflict (/problems/version-conflict, current ticket + Agent A)
    B->>B: Roll back optimistic UI and notify Agent B
```

- **Optimistic concurrency in the database.** Every transition submits the ticket `version` the client observed. Inside a `BEGIN IMMEDIATE` transaction, the update executes `UPDATE tickets SET ..., version = version + 1 WHERE id = :id AND version = :expected`. Zero updated rows produces `409 Conflict` (`/problems/version-conflict`) containing the current ticket and who changed it.
- **Unified claim mechanism.** Claiming a ticket is the `OPEN → IN_PROGRESS` transition. Both concurrent claimants send the same version; one succeeds and the second receives a `409` naming the winner. Future updates such as reassignment reuse the exact same check.
- **Live updates over `GET /api/v1/events` (main track).** An in-memory broker pushes `ticket.created` and `ticket.updated` events after commit:
  - **Ids only.** Each message carries `{"ticket_id", "version"}`, never ticket fields. Clients invalidate matching TanStack Query caches and refetch through normal REST endpoints so authorization stays in one place.
  - **Role-scoped delivery.** Support connections receive all ticket events; employee connections receive events only for tickets they reported.
  - **Keep-alive and bounded queues.** The server sends a `: keep-alive` comment every 15 seconds. Each connection's queue holds about 100 events; if a slow client overflows the queue or its session JWT expires, the server closes the stream and the client reconnects and refetches.
  - **Graceful fallback.** Without an active SSE connection, TanStack Query's refetch-on-window-focus keeps data reasonably fresh.
- **Optimistic client updates.** The SPA shows status transitions immediately and rolls back with an explicit notice on `409`. Queries retry network errors with backoff; mutations and `4xx` responses never retry automatically.

## ⚖️ Consequences

- ✅ Data correctness never depends on SSE delivery; a dropped stream costs freshness, never consistency.
- ✅ No pessimistic locks to hold, renew or clean up after abandoned tabs.
- ✅ SQLite's serialized `BEGIN IMMEDIATE` writes make the conditional version check atomic.
- ⚠️ The in-memory broker requires a single API process (see [SQLite on one instance](0002-sqlite-single-instance.md)).
- ⚠️ Optimistic UI requires explicit rollback and conflict messaging in the frontend.

## 🔀 Alternatives

| Option | Why not |
|---|---|
| **WebSockets** | Full duplex communication is unnecessary here and adds protocol upgrades and connection management overhead; SSE uses plain HTTP and reconnects natively. |
| **Polling only** | Simplest server implementation, but queues stay stale up to the polling interval; we keep refetch-on-window-focus as a fallback instead. |
| **Pessimistic locking** | Locking a ticket while an agent views it requires lock leases, expiry timers and cleanup when tabs close. |

## 🔗 Related

- [API.md](../API.md) — `/api/v1/tickets/{id}/transitions`, `/problems/version-conflict` and `/api/v1/events` format.
- [ARCHITECTURE.md](../ARCHITECTURE.md) — End-to-end sequence diagram of a status transition.
- [0002-sqlite-single-instance.md](0002-sqlite-single-instance.md) — `BEGIN IMMEDIATE` write serialization and single-instance invariant.
- [0003-ticket-workflow-and-history.md](0003-ticket-workflow-and-history.md) — Workflow edges and claim semantics.
