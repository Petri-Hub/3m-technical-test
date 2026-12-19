# ADR-0005: Integer ids and cursor pagination

**Status:** ✅ Accepted · **Date:** 2026-12-19

## 🎯 In short

> All three tables use sequential integer primary keys (`INTEGER PRIMARY KEY` in SQLite, identity columns on Postgres later), so a ticket's database `id` is the same `#1042` identifier people speak and share. Ticket lists use forward-only ("load more") keyset cursor pagination backed by composite indexes matching each filter and sort combination.

## 🧭 Context

The brief requires a ticket list filtered by status, category or priority and sorted by creation date or priority. Live updates mean tickets arrive and change status while agents browse, and the bonus Kanban board loads columns incrementally. Because Helpdesk is an internal single-instance app where every read is authorized, identifiers do not need to resist public enumeration.

## ✅ Decision

- **Integer primary keys everywhere.** `users`, `tickets` and `ticket_events` use SQLite `INTEGER PRIMARY KEY` (mapping to identity columns on Postgres later). The ticket's `id` is the visible `#1042` number; there is no separate ticket number column and no UUID anywhere in the schema or API.
- **Ordinal priority rank.** Priority is stored as an integer (`LOW`=1, `MEDIUM`=2, `HIGH`=3, `URGENT`=4) and exposed by enum name in the API so sorting by priority uses a plain indexed `ORDER BY`.
- **Keyset cursor pagination on every list.**
  - **Default sort (newest first):** `id DESC`, because sequential integer ids follow creation order.
  - **Priority sort:** `priority DESC, id DESC`.
  - **Direction toggle:** an `order` parameter (`desc` | `asc`) flips every key in the sort tuple together so SQLite row-value comparisons (`(priority, id) < (?, ?)`) work directly with the index.
- **"Load more" only.** List responses return `{ items, next_cursor, total }` with no previous cursor. Cursors are opaque base64url strings validated on decode and never stored in the browser URL.
- **Multi-value enum filters and scoping.** `status`, `category` and `priority` each accept multiple enum values: OR within one filter, AND across filters. Employees' queries always enforce `reporter_id = current_user.id`. Sort and filter values are strict enums so client input never touches `ORDER BY`. Page size defaults to 25 and caps at 100.
- **Targeted indexes.**

| Index on `tickets` | Query it serves |
|---|---|
| `PRIMARY KEY (id)` | Unfiltered newest-first list (`ORDER BY id DESC`) |
| `(status, id)` | List or board filtered by `status`, newest first |
| `(status, priority, id)` | List or board filtered by `status`, sorted by `priority` |
| `(priority, id)` | Unfiltered list sorted by `priority` |
| `(reporter_id, id)` | Employee's own tickets list |

## ⚖️ Consequences

- ✅ Simplest possible identifier design: one compact integer key serves both humans and SQL joins with no number allocator.
- ✅ Pages stay stable while new tickets arrive live — no duplicate rows and no skipped tickets.
- ✅ Constant-cost pagination regardless of page depth, directly reusable by paginated Kanban columns.
- ⚠️ No "jump to page 7" control; navigation is forward-only via "load more".
- ⚠️ Adding a new sort option requires a matching cursor shape and index.
- ⚠️ Sequential ids reveal rough ticket counts to signed-in users, which is acceptable inside one company where every read is authorized.

## 🔀 Alternatives

| Option | Why not |
|---|---|
| **UUIDv7 with a separate human number** | Adds two identifiers per ticket and a separate sequential number allocator; worthwhile only with multiple writers, merged datasets or public exposure. |
| **UUIDv4** | Random values scatter inserts across the B-tree index and carry no creation order. |
| **Offset pagination (`LIMIT / OFFSET`)** | Produces duplicates or skipped rows when tickets arrive mid-browse, and scans deeper pages at linearly growing cost. |

## 🔗 Related

- [DATA.md](../DATA.md) — Physical tables and full index catalog.
- [API.md](../API.md) — `GET /api/v1/tickets` query parameters and response shape.
- [0002-sqlite-single-instance.md](0002-sqlite-single-instance.md) — Single-writer SQLite design.
- [0008-frontend-stack-and-api-contract.md](0008-frontend-stack-and-api-contract.md) — Filters and sort in URL, cursor kept out of URL.

## 🔁 Revisit

Revisit the index set after running the k6 load test on the bonus track to verify whether category-only filters or combined filters need additional indexes.
