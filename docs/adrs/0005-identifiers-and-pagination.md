# ADR-0005: Integer ids and page-number pagination

**Status:** ✅ Accepted · **Date:** 2026-12-19

## 🎯 In short

> All three tables use sequential integer primary keys (`INTEGER PRIMARY KEY` in SQLite, identity columns on Postgres later), so a ticket's database `id` is the same `#1042` identifier people speak and share. Ticket lists use offset pagination with page numbers backed by composite indexes matching each filter and sort combination.

## 🧭 Context

The brief requires a ticket list filtered by status, category or priority and sorted by creation date or priority. At this volume (a few hundred tickets a week), lists stay shallow and people expect a standard table with numbered pages they can link to or reload. Because Helpdesk is an internal single-instance app where every read is authorized, identifiers do not need to resist public enumeration.

## ✅ Decision

- **Integer primary keys everywhere.** `users`, `tickets` and `ticket_events` use SQLite `INTEGER PRIMARY KEY` (mapping to identity columns on Postgres later). The ticket's `id` is the visible `#1042` number; there is no separate ticket number column and no UUID anywhere in the schema or API.
- **Ordinal priority rank.** Priority is stored as an integer (`LOW`=1, `MEDIUM`=2, `HIGH`=3, `URGENT`=4) and exposed by enum name in the API so sorting by priority uses a plain indexed `ORDER BY`.
- **Offset pagination with page numbers on every list.**
  - **Parameters:** `page` (integer, minimum 1, default 1) and `page_size` (integer, default 25, minimum 1, maximum 100).
  - **Deterministic sorting:** `sort` (`created` or `priority`) and `order` (`desc` or `asc`) apply the same direction to every key, always ending with `id` as the tiebreaker (`id DESC` for newest first, `priority DESC, id DESC` for priority sort).
  - **Response shape:** list responses return `{ items, total, page, page_size }`. Requesting a page past the end returns empty `items` with the matching `total`.
  - **URL state:** filters, sort and page live together in typed URL search parameters.
- **Multi-value enum filters and scoping.** `status`, `category` and `priority` each accept multiple enum values: OR within one filter, AND across filters. Employees' queries always enforce `reporter_id = current_user.id`. Sort and filter values are strict enums so client input never touches `ORDER BY`.
- **Targeted indexes.** Each secondary index serves a filter and sort combination on `tickets`:

| Index on `tickets` | Query it serves |
|---|---|
| `PRIMARY KEY (id)` | Unfiltered newest-first list (`ORDER BY id DESC`) |
| `(status, id)` | List or board filtered by `status`, newest first |
| `(status, priority, id)` | List or board filtered by `status`, sorted by `priority` |
| `(priority, id)` | Unfiltered list sorted by `priority` |
| `(reporter_id, id)` | Employee's own tickets list |

## ⚖️ Consequences

- ✅ Simplest possible identifier design: one compact integer key serves both humans and SQL joins with no number allocator.
- ✅ Simpler to build and test, with a familiar table and numbered pages.
- ✅ Filters, sort and the current page all live in the URL and survive reloads or shared links.
- ⚠️ Rows can shift between pages while tickets are added or change status.
- ⚠️ Very deep pages get slower as `OFFSET` grows, which only matters at tens of thousands of tickets.
- ⚠️ Sequential ids reveal rough ticket counts to signed-in users, which is acceptable inside one company where every read is authorized.

## 🔀 Alternatives

| Option | Why not |
|---|---|
| **UUIDv7 with a separate human number** | Adds two identifiers per ticket and a separate sequential number allocator; worthwhile only with multiple writers, merged datasets or public exposure. |
| **UUIDv4** | Random values scatter inserts across the B-tree index and carry no creation order. |
| **Keyset cursor pagination ("load more")** | Stays stable while tickets arrive and stays fast at any depth, but adds more code, removes page numbers and keeps the page out of the URL for a volume that does not need it. |

## 🔗 Related

- [DATA.md](../DATA.md) — Physical tables and full index catalog.
- [API.md](../API.md) — `GET /api/v1/tickets` query parameters and response shape.
- [0002-sqlite-single-instance.md](0002-sqlite-single-instance.md) — Single-writer SQLite design.
- [0008-frontend-stack-and-api-contract.md](0008-frontend-stack-and-api-contract.md) — Filters, sort and page in typed URL search parameters.

## 🔁 Revisit

Revisit pagination if the ticket table grows to tens of thousands of tickets or if the list switches to an infinite-scroll view. Revisit the index set when query traces show category-only or combined filters slowing down.
