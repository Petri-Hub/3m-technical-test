# ADR-0002: SQLite on a single instance

**Status:** ✅ Accepted · **Date:** 2026-12-19

## 🎯 In short

> Helpdesk persists all data in a single SQLite file on a persistent volume in WAL mode, owned by one API process. Every write transaction starts with `BEGIN IMMEDIATE` to avoid `SQLITE_BUSY_SNAPSHOT` errors on concurrent claims, and startup runs a `VACUUM INTO` backup before applying Alembic migrations.

## 🧭 Context

The brief allows any database or file-based store as long as we justify the choice. Helpdesk is an internal portal for a small company: tens to a few hundred users and at most a few hundred tickets per week. Reads dominate because support agents keep ticket queues open all day while writes arrive sporadically.

## ✅ Decision

- **Single SQLite file in WAL mode.** Stored on a persistent volume with `journal_mode=WAL`, `foreign_keys=ON`, `busy_timeout=5000` and `synchronous=NORMAL`.
- **`BEGIN IMMEDIATE` on every write transaction.** In WAL mode, a deferred transaction that reads and then writes fails immediately with `SQLITE_BUSY_SNAPSHOT` if another connection committed in between, and `busy_timeout` cannot recover from it. Without `BEGIN IMMEDIATE`, a double claim would return `500` instead of `409`.
- **Pre-migration safety backup.** Before Alembic runs migrations on startup, the app writes a consistent snapshot with SQLite's `VACUUM INTO` so a failed migration leaves a clean copy on disk.
- **Simple connection pooling.** Because SQLite runs in-process, opening a connection is nearly free and aggressive pooling buys little. Every new connection applies the pragmas above inside SQLAlchemy's pool connect event.
- **One API process by design.** Exactly one process owns the file. The in-memory SSE broker and in-memory rate limiter rely on the same single-process invariant.
- **Read-optimized indexes.** Composite indexes match the list queries' filter and sort patterns; slightly slower writes are a good trade in a read-heavy workload.

> [!TIP]
> **Exit path to horizontal scale.** If a second API instance is ever required: switch the SQLAlchemy URL to Postgres, run the existing Alembic migrations, copy the data, move SSE fan-out to Postgres `LISTEN/NOTIFY` or Redis, and move rate limits to Redis. For text search, SQLite's built-in FTS5 comes before adding a search engine.

## ⚖️ Consequences

- ✅ No separate database server to provision, secure, patch or pay for; queries skip the network and complete in microseconds.
- ✅ Backup is a single-file copy, and integration tests run against the real engine with no mocks or containers.
- ✅ WAL mode allows concurrent readers while a writer commits, and `BEGIN IMMEDIATE` serializes conditional updates cleanly.
- ⚠️ One writer at a time and one host: no horizontal scaling, and deploys incur a few seconds of downtime while the persistent volume moves to the new release.
- ⚠️ SQLite enforces column types loosely; SQLAlchemy column types and Alembic migrations keep the schema strict and Postgres-portable.

## 🔀 Alternatives

| Option | Why not |
|---|---|
| **Postgres** | The right choice once multiple instances exist; until then it adds a server to operate with no benefit, and SQLAlchemy keeps migration cheap. |
| **MongoDB** | Embedding history in a ticket document fits the detail view, but filtering by reporter and assignee and keeping user references consistent are relational problems, and it adds another server. |
| **JSON files** | No ACID transactions, no safe concurrent writes and no indexes; we would rebuild a fragile database by hand. |
| **Search engine (Elasticsearch)** | Unneeded overhead with no text search requirement; see [What we left out](0010-what-we-left-out.md). |

## 🔗 Related

- [DATA.md](../DATA.md) — Tables, indexes, pragmas and migration details.
- [0004-concurrency-and-live-updates.md](0004-concurrency-and-live-updates.md) — Optimistic concurrency and in-memory SSE broker.
- [0005-identifiers-and-pagination.md](0005-identifiers-and-pagination.md) — Composite indexes serving cursor pagination.
- [0006-authentication-and-abuse-protection.md](0006-authentication-and-abuse-protection.md) — In-memory rate limiter.
- [0010-what-we-left-out.md](0010-what-we-left-out.md) — Deferred infrastructure choices.

## 🔁 Revisit

The volume assumptions above are estimates, not measurements. The k6 load test on the bonus track measures list latency under concurrent load and either validates SQLite or triggers a move to Postgres.
