---
paths:
  - "api/src/helpdesk/seed.py"
  - "api/src/helpdesk/seed/**"
---

# Seed

## Purpose

> Governs the deterministic starter dataset under `api/src/helpdesk/seed/` that gives local development and hosted demos a lived-in support portal. Seeding through the same schemas, repositories and workflow table as live traffic guarantees every seeded ticket behaves identically to user-created data, and gating writes on an empty database prevents restarts from duplicating rows. Good seed code fixes its random seed, runs all inserts in one serialized write transaction and keeps Argon2id password hashing outside the write lock. This rule does not apply to test builders under `api/tests/support/` or Alembic migrations.

## Rules

### ✅ Do

| Rule | Directive |
|------|-----------|
| **Gate seeding on an empty `users` table** | Return immediately without writing whenever any row exists in `users`, and re-check inside `write_transaction()` — restarts and concurrent startups otherwise duplicate accounts and tickets |
| **Close the pre-check before opening `write_transaction()`** | Wrap the initial emptiness read in `async with session.begin():` before hashing passwords and starting `write_transaction()` — a bare `SELECT` leaves SQLAlchemy's autobegun transaction open and crashes `session.begin()` with `InvalidRequestError` |
| **Replay histories through `workflow.move()` and repositories** | Validate payloads with `NewTicket` and `TicketEdit`, check transitions with `workflow.move()`, compute assignees with `Move.assignee_after()` and persist through `UserRepository` and `TicketRepository` — inserting raw rows skips length caps, assignment preservation on reopen and audit invariants |
| **Sort ticket plans by `created_at` before inserting** | Order planned tickets chronologically ascending before calling `tickets.create()` — list sorting by creation date uses `Ticket.id`, so out-of-order inserts scramble newest-first queues |
| **Use a fixed random seed and UTC timestamps** | Derive every randomized choice from `random.Random(RANDOM_SEED)` and anchor all timestamps to a timezone-aware UTC `reference_time` within the last 21 days — unseeded randomness or naive datetimes break reproducible tests and skew time-in-status displays |
| **Assign unprintable random passwords outside the lock** | Generate a unique non-printable secret per account with `secrets.choice()` and hash it through `features/auth/passwords.py` via `asyncio.to_thread()` before entering `write_transaction()` — known or hardcoded passwords expose seeded accounts in production, and hashing inside the lock stalls SQLite |
| **Import demo emails from `features.auth.service`** | Reference `DEMO_EMPLOYEE_EMAIL` and `DEMO_SUPPORT_EMAIL` directly instead of duplicating the strings — drifting email addresses break one-click demo sign-in with `404` |

### 🚫 Don't

| Rule | Directive |
|------|-----------|
| **No real personal data in the catalog** | Don't put real names, emails or company details in `SEED_USERS` or `SEED_TICKETS` — seed files are tracked publicly and must use invented names with `@helpdesk.example` addresses |
| **No edits after a ticket leaves `OPEN`** | Don't append `EDITED` events or call `apply_edit()` once a ticket has been claimed — editing non-`OPEN` tickets violates the workflow rule enforced by `TicketService.edit()` |
| **No partial commits across users or tickets** | Don't commit each user or ticket in its own transaction — a mid-run failure would leave a non-empty database that skips future seed runs with half-built data |
| **No unguarded database connections** | Don't create raw SQLite connections or skip `database.dispose()` in `finally` — bypassing `open_database()` drops SQLite pragmas and leaked engines hold WAL locks open |

## Reference

| Dataset element | Target | Enforced by |
|-----------------|--------|-------------|
| Accounts | 6 `EMPLOYEE` + 3 `SUPPORT` (including both demo emails) | `SEED_USERS` and `test_seed_populates_empty_database_with_expected_counts_and_full_coverage` |
| Tickets | 60 tickets across every `TicketStatus`, `Category` and `Priority` | `SEED_TICKETS`, `_LIFECYCLE_SLOTS` |
| Time window | Last 21 days (`SEED_WINDOW_DAYS`), strictly increasing UTC event times | `build_ticket_plans()` |
| CLI entry point | `python -m helpdesk.seed` and `make seed` | `helpdesk/seed/__main__.py`, root `Makefile` |
| Automatic demo startup | Runs after `migrate_database()` only when `settings.demo_mode` is `True` | `helpdesk/startup.py` |

## Patterns

### ✅ Correct

```python
async def _apply_seed_transition(
    tickets: TicketRepository,
    ticket_id: int,
    step: PlannedTransition,
    actor_id: int,
) -> None:
    current = await _require_ticket(tickets, ticket_id)
    previous_status = current.status
    move = workflow.move(previous_status, step.to_status)
    assignee_id = move.assignee_after(current, actor_id)

    applied = await tickets.apply_move(
        ticket_id,
        current.version,
        move.to_status,
        assignee_id,
        step.occurred_at,
    )
    if not applied:
        raise RuntimeError(f"Seed transition failed version check on ticket #{ticket_id}")

    await tickets.record_status_change(
        ticket_id,
        previous_status,
        move.to_status,
        actor_id,
        step.occurred_at,
    )
```

### 🚫 Wrong

```python
async def seed_session(session: AsyncSession) -> None:
    if (await session.execute(select(User.id).limit(1))).scalar_one_or_none() is not None:
        return

    async with write_transaction(session):
        user = User(
            email="employee@helpdesk.example",
            name="Jane Doe",
            password_hash=hash_password("demo12345678"),
            role=Role.EMPLOYEE,
        )
        session.add(user)
        session.add(
            Ticket(
                title="Old closed ticket",
                description="Closed directly.",
                category=Category.IT,
                priority=Priority.LOW,
                status=TicketStatus.CLOSED,
                reporter_id=user.id,
            )
        )
```

> Running `SELECT` outside `session.begin()` leaves an autobegun transaction open so `write_transaction(session)` raises `InvalidRequestError`, hardcoding a printable password leaves a known credential in the repository, hashing inside `write_transaction()` holds the SQLite write lock during Argon2id, and inserting a `CLOSED` ticket directly bypasses `workflow.move()`, omits `assignee_id` and leaves `ticket_events` empty.
