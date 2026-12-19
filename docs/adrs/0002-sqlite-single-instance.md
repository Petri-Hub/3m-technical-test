# ADR-0002: SQLite on a single instance

- Status: Accepted
- Date: 2026-12-19

## Context

The brief allows any database, or even files, as long as the choice is justified (TR-4). The product is an internal support portal for a small company: tens to a few hundred users, and at most a few hundred tickets a week. Reads dominate, because agents keep lists open all day while tickets arrive now and then.

## Decision

- **SQLite**, stored as one file on a persistent volume, with `journal_mode=WAL`, `foreign_keys=ON`, `busy_timeout=5000` and `synchronous=NORMAL`.
- **Connection pooling stays simple.** SQLite runs in-process, so opening a connection costs almost nothing and a pool buys little. What matters is that every new connection gets the pragmas above, applied in the pool's connect event.
- **Exactly one API process owns the file.** This is deliberate, and other decisions rely on it: the live-update broker ([ADR-0004](0004-concurrency-and-live-updates.md)) and the rate limiter ([ADR-0006](0006-authentication-and-abuse-protection.md)) keep their state in memory.
- **Indexes match the list queries**, filtering by status and sorting by date or priority ([ADR-0005](0005-identifiers-and-pagination.md)). Writes get slightly slower in exchange, which suits a read-heavy app.

## Consequences

- \+ No database server to run, secure or pay for. Queries skip the network hop and return in microseconds.
- \+ Backup is a copy of one file. Tests run against the real engine, with no mocks or containers.
- \+ WAL lets readers keep reading while a writer commits.
- − One writer at a time. That's fine at this write rate, and it also serializes the conditional updates that prevent double claims.
- − One host: no horizontal scaling, and deploys have a few seconds of downtime while the volume moves to the new release.
- − SQLite's types are loose. SQLAlchemy column types and Alembic migrations keep the schema strict and portable.

**The way out**, if we ever need a second instance: move to Postgres (change the URL, run the Alembic migrations, copy the data), fan live updates out through Postgres `LISTEN/NOTIFY` or Redis, and move rate limits to Redis. For text search, SQLite's built-in FTS5 comes before any search engine.

## Alternatives

- **Postgres:** the right choice once there are several instances. Until then it's a server to run with nothing gained, and the ORM keeps the move cheap.
- **MongoDB:** one document per ticket with its history embedded would fit the detail view. But filtering by reporter and assignee, and keeping users consistent across tickets, are relational problems, and it's another server to run.
- **JSON files:** no transactions, no safe concurrent writes and no indexes. We would end up rebuilding a database by hand.
- **A search engine** such as Elasticsearch: see [ADR-0010](0010-what-we-left-out.md).

Revisit: the volumes above are assumptions, not measurements. The k6 load test on the bonus track measures latency under load and either confirms them or brings this ADR back.
