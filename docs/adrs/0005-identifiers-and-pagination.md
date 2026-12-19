# ADR-0005: UUIDv7, ticket numbers and cursor pagination

- Status: Accepted
- Date: 2026-12-19

## Context

FR-2 and FR-3 ask for a ticket list filtered by status, category or priority and sorted by date or priority. Live updates ([ADR-0004](0004-concurrency-and-live-updates.md)) mean tickets get added and change status while someone is paging through the list, and the Kanban board on the bonus track loads its columns incrementally.

## Decision

- **Primary keys are UUIDv7**, from `uuid.uuid7()` in Python 3.14. They are ordered by time and can't be guessed, and SQLAlchemy's `Uuid` type maps them to native UUIDs on Postgres later.
- **Tickets also get a sequential `number`**, shown as `#1042`. People say ticket numbers over the phone and in chat, and nobody can read out a UUID.
- **Priority is stored as its rank** (`LOW`=1 … `URGENT`=4) and exposed by name in the API, so "sort by priority" is a plain indexed `ORDER BY`.
- **Every list uses keyset (cursor) pagination.** A cursor encodes the last row's sort key plus its id, the tiebreaker that makes the order total: `(created_at, id)` when sorting by date, `(priority, created_at, id)` when sorting by priority. Cursors are opaque base64url strings, validated when decoded.
- **Sort and filter parameters are enums**, so no client value ever reaches `ORDER BY`. Page size defaults to 25 and is capped at 100. Responses include `next_cursor` and the total count for the current filters.
- **Indexes:** `(status, created_at, id)` and `(status, priority, created_at, id)`. Filtering by category or priority alone scans, which is fine at this size.

## Consequences

- \+ Pages stay stable while tickets are being added: no duplicates and no skipped rows.
- \+ Every page costs the same no matter how deep it is, and the Kanban columns reuse the same endpoint with a status filter.
- − No "jump to page 7". The UI pages with "load more" or next and previous.
- − Every sort option needs its own cursor shape and index, so adding one is a deliberate change.

## Alternatives

- **Offset pagination:** the simplest, with page numbers. It returns duplicates or skips rows when tickets are added mid-browse, which live updates make common, and each page costs more the deeper it is.
- **Auto-increment ids only:** they expose how many tickets exist and invite enumeration. We keep the number for people and the UUID for addressing.
- **UUIDv4:** random, so inserts land all over the index and the id carries no time order.
