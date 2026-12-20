---
paths:
  - "api/src/helpdesk/core/live_updates.py"
  - "api/src/helpdesk/features/tickets/service.py"
  - "api/src/helpdesk/features/tickets/router.py"
---

# Live Updates

## Purpose

> Governs how the Helpdesk API publishes ticket changes and streams Server-Sent Events to signed-in browsers through the in-memory broker. Sending lightweight id notifications only after a write commits keeps authorization in one place, prevents phantom refreshes when a transaction rolls back, and bounds memory when a client stalls. Good live-update code keeps the broker on application state, filters delivery by role and reporter ownership, bounds every subscriber queue, emits keep-alive comments on idle connections, and closes streams when a queue overflows or a session expires. This rule does not apply to frontend `EventSource` hooks or query invalidation in `web/`.

## Rules

### ✅ Do

| Rule | Directive |
|------|-----------|
| **Publish only after `write_transaction()` exits** | Call `self._live_updates.publish(...)` after the `async with write_transaction(self._session):` block commits — publishing inside the transaction broadcasts updates for writes that later conflict or roll back |
| **Send ids only on the wire** | Emit `{"ticket_id": ..., "version": ...}` payloads from `TicketChanged.payload()` and let clients refetch over REST — streaming ticket titles or descriptions duplicates authorization and risks leaking private ticket content |
| **Scope delivery by role and reporter** | Check `change.visible_to(principal)` before enqueueing so support agents receive every ticket change and employees receive only tickets they reported — broadcasting to all connections exposes other employees' ticket activity |
| **Keep one bounded queue per stream** | Allocate an `asyncio.Queue(maxsize=100)` per subscriber in `stream_for()` and close a stream whose queue overflows — an unbounded queue lets a stalled browser tab grow API memory without limit |
| **Send `: keep-alive` every 15 seconds** | Emit `format_sse_event(comment="keep-alive")` when a stream stays idle for `keep_alive_seconds` and set `Cache-Control: no-cache` and `X-Accel-Buffering: no` — proxies close quiet streams or buffer chunks without them |
| **Close streams when the session expires** | Cap each wait by the session cookie's `exp` claim from `session_expires_at()` and exit the stream once that timestamp passes — long-lived SSE connections otherwise outlive the 8-hour session JWT |
| **Store the broker on `app.state`** | Instantiate `LiveUpdates()` in `create_app()`, expose it via `AppLiveUpdates`, and call `close_all()` on shutdown — module-level singletons leak streams across tests and stall clean shutdowns |

### 🚫 Don't

| Rule | Directive |
|------|-----------|
| **No publishing inside `write_transaction()`** | Don't call `publish()` before the transaction commits — a concurrent version conflict or database rollback would notify clients about a change that never persisted |
| **No ticket fields or `reporter_id` in SSE data** | Don't serialize ticket bodies, statuses, actors or `reporter_id` into the SSE `data:` JSON — `reporter_id` is used only for server-side visibility filtering, and full ticket state belongs to REST responses |
| **No `response_class=EventSourceResponse` on the decorator** | Don't set `response_class=EventSourceResponse` on `@router.get("/events")` while returning a non-generator or targeting OpenAPI 3.1 — FastAPI treats that decorator setting as a generator SSE route and emits OpenAPI 3.2 `itemSchema`, which Orval's OpenAPI 3.1 validator rejects; return `live_updates.response_for(...)` (`EventSourceResponse`) instead |
| **No swallowing `QueueFull` silently** | Don't drop a single event and keep an overflowed stream open — once a slow client misses an update, detach and close its stream so the browser reconnects and refetches fresh state |

## Reference

| Aspect | Setting or format | Where it lives |
|--------|-------------------|----------------|
| Event names | `ticket.created` (create), `ticket.updated` (edit, transition) | `TicketChanged` in `core/live_updates.py` |
| Wire payload | `{"ticket_id": <int>, "version": <int>}` | `TicketChanged.payload()` |
| Visibility | `Role.SUPPORT` sees all; `Role.EMPLOYEE` sees `user_id == reporter_id` | `TicketChanged.visible_to()` |
| Queue bound | `100` events per open stream; overflow closes only that stream | `LiveUpdates(queue_size=100)` |
| Keep-alive | `: keep-alive` every `15.0` seconds | `LiveUpdates._encode_events()` |
| Response headers | `text/event-stream`, `Cache-Control: no-cache`, `X-Accel-Buffering: no` | `LiveUpdates.response_for()` |

## Patterns

### ✅ Correct

```python
async def create(self, payload: NewTicket, principal: Principal) -> TicketDetail:
    async with write_transaction(self._session):
        ticket = await self._tickets.create(payload, principal.user_id, utc_now())

    self._live_updates.publish(
        TicketChanged.created(ticket.id, ticket.version, ticket.reporter_id)
    )

    return await self._load_detail(ticket.id)
```

### 🚫 Wrong

```python
async def create(self, payload: NewTicket, principal: Principal) -> TicketDetail:
    async with write_transaction(self._session):
        ticket = await self._tickets.create(payload, principal.user_id, utc_now())
        self._live_updates.publish(
            TicketChanged.created(ticket.id, ticket.version, ticket.reporter_id)
        )

    return await self._load_detail(ticket.id)
```

> Publishing inside `write_transaction()` notifies connected clients before SQLite commits; if the commit fails or a sibling write raises, clients receive a phantom event for a ticket that does not exist, and even when it succeeds clients can race the commit and read stale state.
