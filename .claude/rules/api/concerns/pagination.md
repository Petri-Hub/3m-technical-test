---
paths:
  - "api/src/helpdesk/features/*/repository.py"
  - "api/src/helpdesk/features/*/schemas.py"
  - "api/src/helpdesk/features/*/router.py"
---

# Pagination

## Purpose

> Governs offset pagination, repeatable filtering, deterministic sorting and role scoping on list endpoints in the Helpdesk API. Predictable page boundaries and stable tiebreakers let users share filtered URLs and step through pages without rows shifting randomly or leaking across employees. Good list queries share one predicate list between the count and page selects, bound page sizes strictly and always break ties with the integer primary key. This rule does not apply to single-resource lookups or streaming endpoints.

## Rules

### ✅ Do

| Rule | Directive |
|------|-----------|
| **Bound `page` and `page_size` in the query schema** | Validate `page >= 1` and `1 <= page_size <= 100` on the Pydantic `Query()` model — unbounded requests reject nothing at the edge and can pull the entire table into memory |
| **Share predicates between count and page queries** | Build one list of filter conditions and pass it to both `SELECT COUNT(id)` and the paged `SELECT` — drifting predicates report a `total` that contradicts the rows shown |
| **Combine filters with OR within and AND across** | Apply `.in_(values)` for each non-empty repeatable filter and AND every active condition together — treating repeated parameters as AND yields empty results whenever a user selects two statuses |
| **Break every sort tie with `id` in the same direction** | End every `ORDER BY` clause with `Ticket.id.desc()` or `Ticket.id.asc()` matching `order` — sorting only by `priority` leaves equal-priority rows in undefined order across pages |
| **Scope employee queries in the service** | Pass `reporter_id = principal.user_id` for `Role.EMPLOYEE` and `None` for `Role.SUPPORT` so the predicate applies to both `items` and `total` — filtering rows in Python after pagination corrupts page sizes and totals |
| **Return empty items past the last page** | Return `TicketPage(items=[], total=total, page=page, page_size=page_size)` when the offset exceeds `total` — raising `404` on an out-of-range page breaks URL bookmarks when items are resolved or filtered out |

### 🚫 Don't

| Rule | Directive |
|------|-----------|
| **No raw strings in `ORDER BY`** | Don't interpolate or dynamically look up client sort strings on SQLAlchemy models — map strict `StrEnum` members to column expressions so unknown sort keys fail with `422` instead of exposing arbitrary columns |
| **No alphabetical priority sorting** | Don't sort `priority` as text — store and order by the `PriorityRank` integer column (`LOW`=1 through `URGENT`=4) so urgent tickets lead descending queues and use the `(priority, id)` index |
| **No eager loading of history on list queries** | Don't load `Ticket.events` when building `TicketPage` — list rows render `TicketSummary` only, and loading full histories multiplies query work on every queue refresh |

## Reference

| Sort option | `order=desc` | `order=asc` |
|-------------|--------------|-------------|
| `created` | `Ticket.id DESC` | `Ticket.id ASC` |
| `priority` | `Ticket.priority DESC, Ticket.id DESC` | `Ticket.priority ASC, Ticket.id ASC` |

## Patterns

### ✅ Correct

```python
async def list_page(
    self,
    query: TicketListQuery,
    reporter_id: int | None,
) -> tuple[list[Ticket], int]:
    conditions = _filter_conditions(query, reporter_id)
    total = int(
        (
            await self._session.execute(select(func.count(Ticket.id)).where(*conditions))
        ).scalar_one()
    )

    rows = (
        await self._session.execute(
            select(Ticket)
            .options(selectinload(Ticket.reporter), selectinload(Ticket.assignee))
            .where(*conditions)
            .order_by(*_sort_order(query))
            .offset(page_offset(query.page, query.page_size))
            .limit(query.page_size)
        )
    ).scalars()

    return (list(rows), total)
```

### 🚫 Wrong

```python
async def list_page(self, query: TicketListQuery) -> tuple[list[Ticket], int]:
    total = int((await self._session.execute(select(func.count(Ticket.id)))).scalar_one())
    rows = (
        await self._session.execute(
            select(Ticket)
            .where(Ticket.status.in_(query.status))
            .order_by(getattr(Ticket, query.sort))
        )
    ).scalars()
    return (list(rows), total)
```

> Counting without the active filters reports the wrong `total`, `Ticket.status.in_([])` returns zero rows when no status filter was selected, dynamic `getattr` exposes arbitrary columns, and omitting the `id` tiebreaker makes pagination non-deterministic.
