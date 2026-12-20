---
paths:
  - "api/src/helpdesk/features/*/models.py"
---

# Model

## Purpose

> Governs SQLAlchemy ORM models, column types, relationships and indexes under each feature's `models.py`. Models are the single source of truth for Alembic migrations and must align with `docs/DATA.md` and SQLite's async constraints. Good models inherit from `core.database.Base`, use explicit `Mapped[...]` annotations, enforce `lazy="raise"` on every relationship and declare every query-backing index explicitly. This rule does not apply to Pydantic HTTP schemas or query repositories.

## Rules

### ✅ Do

| Rule | Directive |
|------|-----------|
| **Inherit from `core.database.Base`** | Subclass `Base` from `helpdesk.core.database` so every table shares the Alembic naming convention and automatic `UtcDateTime` mapping — custom bases fragment metadata and drop constraint names required by SQLite batch mode |
| **Use `lazy="raise"` on every relationship** | Set `lazy="raise"` on every `relationship()` declaration — implicit lazy loading triggers hidden N+1 queries and crashes under `AsyncSession` with `MissingGreenlet` errors |
| **Store UTC timestamps with `utc_now`** | Annotate timestamp columns as `Mapped[datetime]` (mapped to `UtcDateTime`) and default them with `utc_now` — naive datetimes lose timezone awareness on SQLite and skew durations across time zones |
| **Store priority as integer rank 1–4** | Map `Ticket.priority` through `PriorityRank` (`INTEGER` with `CHECK (priority BETWEEN 1 AND 4)`) — storing strings forces alphabetical sorting instead of urgency order and defeats the `(priority, id)` index |
| **Use `native_enum=False` for enum columns** | Pass `native_enum=False` with an explicit `length` to `sa.Enum(...)` — SQLite has no native enum type, and non-native enums enforce valid values via `CHECK` constraints that work identically on SQLite and Postgres |
| **Declare secondary indexes on `__table_args__`** | Define every composite index from `docs/DATA.md` directly on the model's `__table_args__` — keeping indexes on the model lets Alembic autogenerate and `alembic check` catch missing indexes |
| **Register new model modules in `migrations/env.py`** | Import every new `models.py` module in `api/migrations/env.py` — tables not imported before `Base.metadata` is inspected are invisible to Alembic autogenerate |

### 🚫 Don't

| Rule | Directive |
|------|-----------|
| **No bidirectional imports across features** | Don't add back-references on `User` pointing into `helpdesk.features.tickets` — feature dependencies must stay one-way (`tickets` may import `auth.models`, never the reverse) |
| **No UUID primary keys or separate ticket number columns** | Don't replace sequential `Integer` primary keys with UUIDs — ADR-0005 binds `#id` directly to the integer primary key for both human references and deterministic sort tiebreakers |
| **No mutable defaults or `datetime.utcnow()`** | Don't use `datetime.utcnow()` or call `utc_now()` at class-definition time — `utcnow()` is naive and deprecated, and calling the default eagerly freezes one timestamp for every row |

## Reference

| Table | Indexes declared on `__table_args__` |
|-------|--------------------------------------|
| `tickets` | `(status, id)`, `(status, priority, id)`, `(priority, id)`, `(reporter_id, id)` |
| `ticket_events` | `(ticket_id, id)` |

## Patterns

### ✅ Correct

```python
class TicketEvent(Base):
    __tablename__ = "ticket_events"
    __table_args__ = (Index("ix_ticket_events_ticket_id_id", "ticket_id", "id"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    ticket_id: Mapped[int] = mapped_column(ForeignKey("tickets.id"), nullable=False)
    type: Mapped[TicketEventType] = mapped_column(
        Enum(TicketEventType, native_enum=False, length=16),
        nullable=False,
    )
    from_status: Mapped[TicketStatus | None] = mapped_column(
        Enum(TicketStatus, native_enum=False, length=16),
        nullable=True,
    )
    to_status: Mapped[TicketStatus] = mapped_column(
        Enum(TicketStatus, native_enum=False, length=16),
        nullable=False,
    )
    actor_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)
    occurred_at: Mapped[datetime] = mapped_column(nullable=False, default=utc_now)

    ticket: Mapped[Ticket] = relationship(back_populates="events", lazy="raise")
    actor: Mapped[User] = relationship(foreign_keys=[actor_id], lazy="raise")
```

### 🚫 Wrong

```python
class TicketEvent(Base):
    __tablename__ = "ticket_events"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    ticket_id: Mapped[int] = mapped_column(ForeignKey("tickets.id"))
    occurred_at: Mapped[datetime] = mapped_column(default=datetime.now(UTC))

    ticket: Mapped[Ticket] = relationship()
```

> Calling `datetime.now(UTC)` at import time gives every event the process startup timestamp, omitting `lazy="raise"` causes silent async lazy-load crashes, and dropping the `(ticket_id, id)` index turns every ticket detail lookup into a table scan.
