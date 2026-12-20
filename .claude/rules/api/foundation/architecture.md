---
paths:
  - "api/**"
---

# Architecture

## Purpose

> Governs where code lives in the API, which packages may import each other, and how writes reach the database. Clear boundaries let several features grow in parallel without tangling, and one shared way of writing keeps two agents claiming the same ticket from corrupting each other's work. Applies to every module under `api/src/helpdesk/`; one-time setup such as the app factory and the migration environment is not covered here.

## Rules

### ✅ Do

| Rule | Directive |
|------|-----------|
| **Slice by feature** | Put each feature's code in `helpdesk/features/<feature>/` and shared infrastructure in `helpdesk/core/` — grouping by layer instead spreads one feature across the whole tree and makes parallel work collide |
| **Write inside `write_transaction`** | Wrap every change to the database in `async with write_transaction(session):` — it takes the database's write lock at the start, so two people changing the same ticket queue up instead of one crashing halfway through |
| **One kind of code per module** | Keep each module to one job: `errors.py` holds exceptions, `schemas.py` the HTTP models, `models.py` the tables, `repository.py` the queries, `service.py` the rules, `dependencies.py` every `Depends` provider and its `Annotated` alias, `router.py` the endpoints. An error that only one feature raises lives in that feature's `errors.py`, and only generic ones stay in `core/errors.py` — a service file that also defines exceptions and providers makes the reader hunt for each kind of thing |
| **Wire the app only in `main.py`** | Register every middleware, exception handler, OpenAPI hook, router and instrumentation inside `create_app()`, each as a named step such as `_answer_errors_with_problem_details(app)`; `core` and feature modules expose the functions and never receive the `FastAPI` app — registration scattered across modules hides how the app is assembled and mixes wiring with the code being wired |
| **Raise a `DomainError` subclass** | Signal a business failure by raising a `DomainError` subclass, which the handlers in `core/problem_details.py` turn into Problem Details — hand-built error responses drift from the error format the web client is generated from |
| **Export the contract after API changes** | Run `make openapi` and commit `contract/openapi.json` whenever a route or schema changes — `make check` fails while the committed contract and the code disagree |
| **Expose routes through a module-level router** | Declare routes on an `APIRouter` at module level and include it in `create_app()` — routes defined inside functions are hidden from readers and from tools that scan modules |

### 🚫 Don't

| Rule | Directive |
|------|-----------|
| **No feature imports in `core`** | Don't import anything from `helpdesk.features` inside `helpdesk.core` — import-linter fails the build, and a core that knows a feature can no longer be shared by all of them |
| **No database connection of your own** | Don't create a SQLAlchemy engine or session anywhere but `core/database.py`; take the session from the `get_session` dependency — a connection made elsewhere skips the SQLite settings and the write lock, so concurrent writes start failing |
| **No `HTTPException` for business failures** | Don't raise FastAPI's `HTTPException` when a business rule fails — it carries no problem type, so the web client can't tell one failure from another |

## Reference

| Package | Owns | May import |
|---------|------|------------|
| `helpdesk.core` | Settings, the database and `write_transaction`, Problem Details | Standard library and third-party packages |
| `helpdesk.features.*` | Models, repositories, services, schemas and routers of one feature | `helpdesk.core`, plus another feature's models and service |
| `helpdesk.main` | `create_app()`, the lifespan, CORS and `/health` | `helpdesk.core` and feature routers |
| `helpdesk.startup` | The backup and migration run before the server starts | `helpdesk.core.settings` and Alembic |
| `helpdesk.contract` | Exporting `contract/openapi.json` | `helpdesk.core.settings` and `helpdesk.main` |

## Patterns

### ✅ Correct

```python
router = APIRouter(tags=["health"])


@router.get("/health", operation_id="health", response_model=HealthStatus)
async def health(session: Annotated[AsyncSession, Depends(get_session)]) -> HealthStatus:
    try:
        await session.execute(text("SELECT 1"))
    except (SQLAlchemyError, OSError) as error:
        raise ServiceUnavailableError("Database is unreachable") from error

    return HealthStatus(status="ok")
```

### 🚫 Wrong

```python
engine = create_async_engine("sqlite+aiosqlite:///data/helpdesk.db")


@router.get("/tickets")
async def list_tickets() -> list[TicketSummary]:
    async with AsyncSession(engine) as session:
        ...
```

> This connection never gets the SQLite settings or the write lock, so it ignores foreign keys and, under concurrent claims, fails with a database error instead of waiting its turn.
