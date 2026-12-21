# Data model

## 🎯 In short

> Helpdesk stores all state in three SQLite tables (`users`, `tickets` and `ticket_events`) inside a single database file on a persistent volume. Every primary key is a sequential integer, tickets carry an optimistic-lock `version` column, and every ticket creation, edit, reclassification or status change appends an immutable event row in the same transaction. All timestamps are stored in UTC and formatted in the viewer's local time in the browser.

## 🗄️ Entity-relationship diagram

```mermaid
erDiagram
    USERS {
        int id PK
        text email UK
        text name
        text password_hash
        text role
        timestamp created_at
    }

    TICKETS {
        int id PK
        text title
        text description
        text category
        int priority
        text status
        int reporter_id FK
        int assignee_id FK
        int version
        timestamp created_at
        timestamp updated_at
    }

    TICKET_EVENTS {
        int id PK
        int ticket_id FK
        text type
        text from_status
        text to_status
        text category
        text priority
        int actor_id FK
        timestamp occurred_at
    }

    USERS ||--o{ TICKETS : "reports (reporter_id)"
    USERS ||--o{ TICKETS : "assigned (assignee_id)"
    TICKETS ||--|{ TICKET_EVENTS : "records"
    USERS ||--o{ TICKET_EVENTS : "acts (actor_id)"
```

## 🧱 Tables

### `users`

| Column | Type | Constraints |
|---|---|---|
| `id` | `INTEGER` | `PRIMARY KEY` (identity column on Postgres later) |
| `email` | `TEXT` | `NOT NULL UNIQUE`, normalized to lowercase on write |
| `name` | `TEXT` | `NOT NULL` |
| `password_hash` | `TEXT` | `NOT NULL`, Argon2id hash via `pwdlib` (random salt embedded) |
| `role` | `TEXT` | `NOT NULL`, enum `EMPLOYEE` \| `SUPPORT` |
| `created_at` | `TIMESTAMP` | `NOT NULL`, UTC |

### `tickets`

| Column | Type | Constraints |
|---|---|---|
| `id` | `INTEGER` | `PRIMARY KEY`, also the human-facing ticket number (`#1042`) |
| `title` | `TEXT` | `NOT NULL`, trimmed, 3–120 characters |
| `description` | `TEXT` | `NOT NULL`, trimmed, 1–5000 characters |
| `category` | `TEXT` | `NOT NULL`, enum `IT` \| `FACILITIES` \| `HR` \| `OTHER` |
| `priority` | `INTEGER` | `NOT NULL`, rank `1`–`4` (`LOW`=1, `MEDIUM`=2, `HIGH`=3, `URGENT`=4); exposed by name in the API |
| `status` | `TEXT` | `NOT NULL`, enum `OPEN` \| `IN_PROGRESS` \| `RESOLVED` \| `CLOSED`, default `OPEN` |
| `reporter_id` | `INTEGER` | `NOT NULL`, `FOREIGN KEY` → `users(id)` |
| `assignee_id` | `INTEGER` | `NULLABLE`, `FOREIGN KEY` → `users(id)`; set on `OPEN → IN_PROGRESS`, preserved on reopen |
| `version` | `INTEGER` | `NOT NULL DEFAULT 1`, incremented on every update for optimistic locking |
| `created_at` | `TIMESTAMP` | `NOT NULL`, UTC |
| `updated_at` | `TIMESTAMP` | `NOT NULL`, UTC |

### `ticket_events`

| Column | Type | Constraints |
|---|---|---|
| `id` | `INTEGER` | `PRIMARY KEY` |
| `ticket_id` | `INTEGER` | `NOT NULL`, `FOREIGN KEY` → `tickets(id)` |
| `type` | `TEXT` | `NOT NULL`, enum `CREATED` \| `STATUS_CHANGED` \| `EDITED` \| `RECLASSIFIED` |
| `from_status` | `TEXT` | `NULLABLE`; `NULL` on `CREATED` and `RECLASSIFIED`, prior status on `STATUS_CHANGED`, `OPEN` on `EDITED` |
| `to_status` | `TEXT` | `NOT NULL`; `OPEN` on `CREATED` and `EDITED`, current status on `RECLASSIFIED`, target status on `STATUS_CHANGED` |
| `category` | `TEXT` | `NULLABLE`, enum `IT` \| `FACILITIES` \| `HR` \| `OTHER`; classification after `RECLASSIFIED`, `NULL` for other event types |
| `priority` | `TEXT` | `NULLABLE`, enum `LOW` \| `MEDIUM` \| `HIGH` \| `URGENT`; classification after `RECLASSIFIED`, `NULL` for other event types |
| `actor_id` | `INTEGER` | `NOT NULL`, `FOREIGN KEY` → `users(id)` |
| `occurred_at` | `TIMESTAMP` | `NOT NULL`, UTC |

> [!NOTE]
> **Append-only audit trail.** Rows in `ticket_events` are inserted in the same transaction as the `tickets` write and are never updated or deleted. Time in status is derived from the gap between consecutive `occurred_at` timestamps.

## ⚡ Indexes

Every secondary index on `tickets` exists to serve a specific list filter and sort.

| Table | Index | Query it serves |
|---|---|---|
| `tickets` | `PRIMARY KEY (id)` | Unfiltered newest-first list (`ORDER BY id DESC`) and single-ticket lookups |
| `tickets` | `(status, id)` | Ticket list or board filtered by `status`, sorted newest first |
| `tickets` | `(status, priority, id)` | Ticket list or board filtered by `status`, sorted by `priority` |
| `tickets` | `(priority, id)` | Unfiltered ticket list sorted by `priority` |
| `tickets` | `(reporter_id, id)` | Employee's own ticket list, sorted newest first |
| `ticket_events` | `(ticket_id, id)` | Chronological history on the ticket detail view |

Filtering by `category` or `priority` without a matching leading column scans at this table size. If query traces show those filters slowing down, they get a matching index.

## 📌 SQLite settings and migrations

Readers that never wait for writers and safe concurrent claims depend on applying the same pragmas to every new connection in SQLAlchemy's connect event.

| Setting | Purpose |
|---|---|
| `journal_mode=WAL` | Allows concurrent readers while one writer commits. |
| `foreign_keys=ON` | Enforces foreign-key constraints on every connection (disabled by default in SQLite). |
| `busy_timeout=5000` | Waits up to five seconds on write-lock contention instead of failing immediately. |
| `synchronous=NORMAL` | Balances crash safety and write speed in WAL mode without an extra `fsync` per commit. |
| `BEGIN IMMEDIATE` | Acquires the write lock at the start of every write transaction so read-then-write updates never fail with `SQLITE_BUSY_SNAPSHOT`. |

- **Batch-mode migrations.** Alembic runs with batch mode enabled because SQLite recreates tables to alter columns or constraints.
- **Pre-migration backup.** Before Alembic runs on container startup, the app copies the live database file with SQLite's `VACUUM INTO` so a bad migration leaves a clean backup on the persistent volume.
- **Explicit relationship loading.** SQLAlchemy models set `lazy="raise"` so hidden queries and async lazy-load errors fail loudly in tests.
- **UTC everywhere on disk.** Every timestamp is stored in UTC; the browser formats dates in the viewer's local time zone.

## 🌱 Seed dataset

The seed script populates a lived-in workspace so anyone opening the local or hosted demo sees realistic queues and histories immediately.

- **Idempotent on empty database.** The seed command runs only when the database has no users, preventing duplicate rows on restart.
- **Deterministic output.** A fixed random seed generates the same accounts, tickets and timestamps on every run so screenshots and tests remain reproducible.
- **Users.** Six employees and three support agents, including the demo employee and demo support agent used when `DEMO_MODE=true`.
- **Tickets and histories.** About 60 tickets spread across the last three weeks, covering every status, category and priority, with plausible timelines (claimed hours after creation, resolved days later, a few reopened).

<details>
<summary>Sample seeded tickets</summary>

- "VPN drops every ten minutes" (`IT`, `HIGH`)
- "Projector in meeting room 3B won't turn on" (`FACILITIES`, `MEDIUM`)
- "November payslip shows the wrong overtime" (`HR`, `URGENT`)

</details>

## 🔗 Related

- [ARCHITECTURE.md](ARCHITECTURE.md) — High-level system and container diagrams.
- [API.md](API.md) — Request models, query parameters and response shapes backed by these tables.
- [0002-sqlite-single-instance.md](adrs/0002-sqlite-single-instance.md) — SQLite pragmas, `BEGIN IMMEDIATE` and Postgres migration path.
- [0003-ticket-workflow-and-history.md](adrs/0003-ticket-workflow-and-history.md) — Workflow state machine and append-only `ticket_events`.
- [0005-identifiers-and-pagination.md](adrs/0005-identifiers-and-pagination.md) — Integer primary keys, priority ranks and page-number pagination.
