# ADR-0003: Ticket workflow and an append-only history

- Status: Accepted
- Date: 2026-12-19

## Context

FR-4 defines the workflow Open → In progress → Resolved → Closed, and FR-5 asks for the status history. The brief says nothing about moving backwards or about who owns a ticket. Event sourcing was proposed as the way to keep the history.

## Decision

**The workflow is a transition table in one module**, the only place transitions are defined:

| From | To | When |
|---|---|---|
| `OPEN` | `IN_PROGRESS` | An agent takes the ticket and becomes its assignee |
| `IN_PROGRESS` | `RESOLVED` | The agent believes the problem is fixed |
| `RESOLVED` | `CLOSED` | The resolution is confirmed |
| `RESOLVED` | `IN_PROGRESS` | Reopen: the fix didn't work |

- `CLOSED` is final. A recurring problem gets a new ticket.
- Only `SUPPORT` users change status. Moving a ticket to `IN_PROGRESS` assigns it to the agent who moved it, which is how a ticket gets claimed ([ADR-0004](0004-concurrency-and-live-updates.md)).

**History is an append-only `ticket_events` table**: ticket, event type (`CREATED`, `STATUS_CHANGED`, `ASSIGNED`), previous and new status, actor, and time in UTC. Each event is written in the same transaction as the change it records, and events are never updated or deleted. The `tickets` row remains the source of truth for the current state.

## Consequences

- \+ The detail view gets the full history: who did what and when, and how long the ticket sat in each status, from the gap between consecutive events.
- \+ An audit trail comes for free, and the same events feed live updates.
- \+ The rules sit in one small table that unit tests cover completely.
- − Every change writes two rows. Both go in one transaction, and the ticket service is the only writer of either table.

## Alternatives

- **Event sourcing**, where the current state is rebuilt from events: it brings projections, replays, event versioning and snapshots. An append-only log next to the current state gives the same history and audit trail without that machinery.
- **Strictly linear:** exactly the brief's arrows, but it has no answer for a fix that didn't work.
- **Any move allowed:** flexible, but then the "defined workflow" in the brief means nothing.

Revisit: letting employees confirm or reject a resolution before it closes is a natural next step, in [ROADMAP.md](../ROADMAP.md) under Later.
