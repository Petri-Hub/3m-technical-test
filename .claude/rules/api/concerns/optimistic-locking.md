---
paths:
  - "api/src/helpdesk/features/*/service.py"
  - "api/src/helpdesk/features/*/repository.py"
---

# Optimistic Locking

## Purpose

> Governs version-checked ticket mutations so two agents claiming the same ticket or two tabs editing it at once never overwrite each other silently. Every ticket carries an integer `version` starting at 1, and every mutation runs inside a serialized SQLite write transaction with a conditional `UPDATE` that fails with `409 Conflict` when the caller holds stale state. Good locking code keeps the mutation and its audit event atomic and returns the latest ticket snapshot naming who won. This rule does not apply to ticket creation or read-only queries.

## Rules

### ✅ Do

| Rule | Directive |
|------|-----------|
| **Wrap writes in `write_transaction()`** | Open every mutation with `async with write_transaction(self._session):` — starting with `BEGIN IMMEDIATE` queues two concurrent claimants cleanly instead of failing the second one halfway through with `SQLITE_BUSY_SNAPSHOT` |
| **Guard every update with `WHERE id = :id AND version = :expected`** | Increment `version = Ticket.version + 1` in a conditional `UPDATE ... RETURNING id` that checks the caller's version — unconditional updates silently overwrite concurrent edits or claims |
| **Check version before rejecting stale workflow moves** | Skip workflow rejection when `ticket.version != expected_version` and let the conditional update produce `VersionConflictError` — checking the new status first turns a concurrent double claim into `/problems/invalid-transition` instead of `/problems/version-conflict` |
| **Write the audit event in the same transaction** | Insert the `EDITED` or `STATUS_CHANGED` row inside the same `write_transaction()` after the conditional update succeeds — committing the ticket without the event breaks history, and writing the event on a conflict records a change that never happened |
| **Capture `from_status` before the `UPDATE`** | Read `previous_status = ticket.status` before executing `apply_move()` — SQLAlchemy's session synchronization updates the loaded ORM object in memory and would record `to_status` as `from_status` |
| **Refresh reads with `populate_existing=True`** | Load ticket detail queries with `.execution_options(populate_existing=True)` — the session factory sets `expire_on_commit=False`, so post-update reads without it return stale versions and missing history events |
| **Return the current ticket and last actor on `409`** | Raise `VersionConflictError(current)` carrying the fresh `TicketDetail` and `changed_by` — the frontend needs both to roll back its optimistic state and tell the user who changed the ticket first |

### 🚫 Don't

| Rule | Directive |
|------|-----------|
| **No read-then-write outside `write_transaction()`** | Don't load a ticket in one transaction and update it in another — another writer can commit between the two transactions and leave the audit trail inconsistent |
| **No checking version before ownership on edits** | Don't raise `VersionConflictError` before confirming `ticket.reporter_id == principal.user_id` — conflict responses carry the full ticket detail, which would leak another employee's ticket |

## Reference

| Conflict condition | Exception | HTTP status | Problem `type` |
|--------------------|-----------|-------------|----------------|
| Caller submitted an outdated `version` | `VersionConflictError` | `409` | `/problems/version-conflict` |
| Reporter edited a ticket no longer `OPEN` | `TicketNotEditableError` | `409` | `/problems/ticket-not-editable` |
| Support agent requested a disallowed status move at current `version` | `InvalidTransitionError` | `409` | `/problems/invalid-transition` |

## Patterns

### ✅ Correct

```python
async def transition(
    self,
    ticket_id: int,
    to_status: TicketStatus,
    expected_version: int,
    agent: Principal,
) -> TicketDetail:
    async with write_transaction(self._session):
        ticket = await self._existing_ticket(ticket_id)
        previous_status = ticket.status
        assignee_id = _next_assignee(ticket, to_status, expected_version, agent.user_id)

        changed_at = utc_now()
        applied = await self._tickets.apply_move(
            ticket.id,
            expected_version,
            to_status,
            assignee_id,
            changed_at,
        )
        if not applied:
            raise VersionConflictError(await self._load_detail(ticket.id))

        await self._tickets.record_status_change(
            ticket.id,
            previous_status,
            to_status,
            agent.user_id,
            changed_at,
        )

    return await self._load_detail(ticket.id)
```

### 🚫 Wrong

```python
async def transition(
    self,
    ticket_id: int,
    to_status: TicketStatus,
    expected_version: int,
    agent: Principal,
) -> TicketDetail:
    ticket = await self._existing_ticket(ticket_id)
    move = workflow.move(ticket.status, to_status)

    ticket.status = move.to_status
    ticket.version += 1
    await self._session.commit()
    return await self._load_detail(ticket.id)
```

> Mutating outside `write_transaction()` loses the `BEGIN IMMEDIATE` write lock, validating `workflow.move()` before checking the version turns a double claim into `/problems/invalid-transition`, skipping `WHERE version = :expected` lets a stale request overwrite the winner, and committing without inserting a `TicketEvent` breaks the audit trail.
