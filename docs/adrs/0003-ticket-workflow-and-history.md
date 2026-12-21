# ADR-0003: Ticket workflow and an append-only history

**Status:** ✅ Accepted · **Date:** 2026-12-19

## 🎯 In short

> Allowed ticket status transitions live in a single transition table covering `OPEN → IN_PROGRESS → RESOLVED → CLOSED` plus reopen (`RESOLVED → IN_PROGRESS`). Only `OPEN → IN_PROGRESS` claims and assigns the ticket, reporters may edit their own `OPEN` tickets until they are claimed, support agents may reclassify non-closed tickets, and an append-only `ticket_events` table records `CREATED`, `STATUS_CHANGED`, `EDITED` and `RECLASSIFIED` events in the same transaction as every change.

## 🧭 Context

The brief specifies the workflow Open → In progress → Resolved → Closed and requires a status history on the detail view. The brief leaves backward moves, reopening, assignment and closure rules open. Event sourcing was also considered for maintaining history.

## ✅ Decision

```mermaid
stateDiagram-v2
    [*] --> OPEN : CREATED (reporter)
    OPEN --> IN_PROGRESS : Claim (SUPPORT, sets assignee)
    IN_PROGRESS --> RESOLVED : Resolve (SUPPORT)
    RESOLVED --> CLOSED : Close (SUPPORT)
    RESOLVED --> IN_PROGRESS : Reopen (SUPPORT, keeps assignee)
    CLOSED --> [*]
```

- **Single transition table.** All allowed edges live in one backend module (`features/tickets/workflow.py`):

| From | To | Rule |
|---|---|---|
| `OPEN` | `IN_PROGRESS` | Support agent claims the ticket and becomes its `assignee` |
| `IN_PROGRESS` | `RESOLVED` | Any support agent marks the issue fixed |
| `RESOLVED` | `CLOSED` | Any support agent closes the ticket; terminal state |
| `RESOLVED` | `IN_PROGRESS` | Reopen: any support agent resumes work; existing `assignee` stays unchanged |

- **Creation and role permissions.** Both `EMPLOYEE` and `SUPPORT` users may create tickets, and the creator becomes the `reporter`. Any `SUPPORT` user may execute any allowed transition. `CLOSED` is final; a recurring issue gets a new ticket.
- **Editing.** The reporter may edit their own ticket's title, description, category and priority while it is `OPEN`, using the same optimistic-lock `version` check as transitions. Once claimed, the ticket can no longer be edited. Each edit appends an `EDITED` event with both `from_status` and `to_status` set to `OPEN`.
- **Reclassification.** Any support agent may reclassify a ticket's category and priority while it is not `CLOSED`, using the same optimistic-lock `version` check, and each change is recorded as a `RECLASSIFIED` event holding the new category and priority.
- **Assignment semantics.** Only `OPEN → IN_PROGRESS` sets `assignee_id` to the acting agent. Reopening from `RESOLVED` to `IN_PROGRESS` preserves the existing `assignee_id`.
- **Append-only `ticket_events` log.** Records `ticket_id`, `type` (`CREATED`, `STATUS_CHANGED`, `EDITED` or `RECLASSIFIED`), `from_status` (`null` on `CREATED` and `RECLASSIFIED`, `OPEN` on `EDITED`), `to_status`, nullable `category` and `priority` (populated on `RECLASSIFIED`), `actor_id` and `occurred_at` in UTC. Events are written in the same transaction as the `tickets` mutation and are never updated or deleted. The `tickets` row remains the source of truth for current state.

## ⚖️ Consequences

- ✅ The detail screen gets a complete audit trail — who changed what and when, plus time spent in each status from gaps between consecutive events.
- ✅ The entire state machine fits in one small table covered 100% by unit tests.
- ✅ Keeping `tickets` as current state avoids event-sourcing replay machinery while delivering identical history.
- ⚠️ Every creation or transition writes two rows; both execute inside one `BEGIN IMMEDIATE` transaction owned exclusively by the ticket service.

## 🔀 Alternatives

| Option | Why not |
|---|---|
| **Event sourcing** | Rebuilding state from events adds projections, replay pipelines, schema versioning and snapshots without solving any requirement an append-only log misses. |
| **Strictly linear workflow** | Matches the brief's arrows literally, but leaves no way to handle a fix that did not work. |
| **Unrestricted transitions** | Maximum flexibility, but undermines the brief's requirement for a defined workflow. |

## 🔗 Related

- [REQUIREMENTS.md](../REQUIREMENTS.md) — Status management, ticket detail and workflow assumptions.
- [DATA.md](../DATA.md) — `tickets` and `ticket_events` column definitions.
- [ROADMAP.md](../ROADMAP.md) — Later items for resolution confirmation and reassignment.
- [0004-concurrency-and-live-updates.md](0004-concurrency-and-live-updates.md) — Version checks on claims and transitions.

## 🔁 Revisit

Letting employees confirm or reject a resolution before a ticket moves to `CLOSED`, and allowing agents to reassign tickets, are tracked in the Later section of [ROADMAP.md](../ROADMAP.md).
