---
paths:
  - "api/src/helpdesk/features/*/schemas.py"
---

# Schema

## Purpose

> Governs Pydantic request, query and response models under each feature's `schemas.py`. These models define the HTTP contract exported to `contract/openapi.json` and translated by Orval into TypeScript types and Zod form validators. Good schemas reject unknown fields, strip and cap every string, and express closed sets with `StrEnum`. This rule does not apply to SQLAlchemy ORM models or application settings.

## Rules

### ✅ Do

| Rule | Directive |
|------|-----------|
| **Forbid extra fields on every schema** | Set `model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)` on request and response schemas — allowing extra keys lets clients send server-owned fields like `status` or `reporter_id` without failing validation |
| **Cap every string and integer field** | Put explicit `min_length` and `max_length` on strings and `ge`/`le` bounds on integers — unbounded inputs weaken abuse protection and leave generated Zod validators without length limits |
| **Use `StrEnum` for closed sets** | Represent roles, statuses, categories, priorities, event types and sort options as `StrEnum` values — plain `str` fields turn typos into runtime bugs and erase enum unions from the generated TypeScript types |
| **Validate cross-field invariants with `model_validator`** | Enforce multi-field rules such as requiring at least one editable field in `TicketEdit` inside a `@model_validator(mode="after")` — checking them later in services splits validation errors between `422` and ad-hoc failures |
| **Separate HTTP schemas from ORM models** | Keep Pydantic models in `schemas.py` with `from_attributes=True` on read models instead of returning SQLAlchemy rows directly — returning ORM objects leaks internal columns like `password_hash` and triggers lazy-load errors |

### 🚫 Don't

| Rule | Directive |
|------|-----------|
| **No `dict` or `Any` payloads** | Don't type request bodies or response fields as `dict[str, Any]` or `object` — untyped payloads disappear from OpenAPI and force the frontend to cast raw JSON |
| **No server-owned fields on write schemas** | Don't accept `id`, `status`, `reporter_id`, `assignee_id` or timestamps on creation or edit request models — clients must never supply fields owned by the server |
| **No unbounded page sizes** | Don't allow `page_size` without `ge=1, le=100` — an unbounded page size lets a single request load the entire ticket table into memory |

## Reference

| Field kind | Standard bounds |
|------------|-----------------|
| Email | `EmailStr = Field(max_length=254)` |
| User name | `str = Field(min_length=1, max_length=120)` |
| Registration password | `str = Field(min_length=12, max_length=128)` |
| Ticket title | `str = Field(min_length=3, max_length=120)` |
| Ticket description | `str = Field(min_length=1, max_length=5000)` |
| Optimistic lock version | `int = Field(ge=1)` |
| Pagination | `page: int = Field(default=1, ge=1)`, `page_size: int = Field(default=25, ge=1, le=100)` |

## Patterns

### ✅ Correct

```python
class TicketEdit(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    title: str | None = Field(default=None, min_length=3, max_length=120)
    description: str | None = Field(default=None, min_length=1, max_length=5000)
    category: Category | None = None
    priority: Priority | None = None
    version: int = Field(ge=1)

    @model_validator(mode="after")
    def _require_at_least_one_change(self) -> Self:
        editable_values = (self.title, self.description, self.category, self.priority)
        if all(value is None for value in editable_values):
            raise ValueError("At least one editable field must be provided")

        return self
```

### 🚫 Wrong

```python
class TicketEdit(BaseModel):
    title: str | None = None
    description: str | None = None
    status: str | None = None
    version: int
```

> Omitting `extra="forbid"`, length caps and the non-empty check allows blank or oversized titles, empty PATCH bodies and unknown fields; exposing `status` as a plain `str` lets clients bypass the workflow state machine.
