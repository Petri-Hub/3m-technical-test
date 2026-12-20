---
paths:
  - "api/**"
---

# Architecture

## Purpose

> Governs where modules live, which packages may import each other, and how application state and transactions are wired in the Helpdesk API. Enforced boundaries prevent circular imports across parallel feature work and keep SQLite concurrency guarantees intact. Applies to all production and migration code in the API package; test fixtures follow their own conventions.

## Rules

### ✅ Do

| Rule | Directive |
|------|-----------|
| **Slice by feature** | Place domain modules inside `helpdesk/features/<feature>/` and shared infrastructure inside `helpdesk/core/` — layer-first folders scatter every feature across the tree and cause merge conflicts |
| **Build the app in a factory** | Create the FastAPI instance, database handle, CORS middleware and error handlers inside `create_app(settings)` — module-level singletons read environment variables at import time and leak database state across tests |
| **Wrap writes in `write_transaction`** | Acquire SQLite write locks with `async with write_transaction(session):` — a default deferred transaction that reads then writes fails with `SQLITE_BUSY_SNAPSHOT` under concurrent claims |
| **Raise `DomainError` subclasses** | Signal domain failures by raising a `DomainError` subclass handled once in `core/errors.py` — returning ad-hoc error dicts breaks the RFC 9457 `application/problem+json` contract |
| **Export contract drift-free** | Run `make openapi` and commit `contract/openapi.json` whenever a route or schema changes — `make check` fails on any diff between the app and the committed contract |

### 🚫 Don't

| Rule | Directive |
|------|-----------|
| **No feature imports in `core`** | Don't import anything from `helpdesk.features` inside `helpdesk.core` — `import-linter` fails the build and coupling core to a feature breaks slice isolation |
| **No raw engine creation in routes** | Don't instantiate SQLAlchemy engines or sessions outside `core/database.py` — bypassing `open_database()` skips the WAL, foreign-key, busy-timeout and `BEGIN IMMEDIATE` listeners |
| **No raw `HTTPException` for domain errors** | Don't raise FastAPI's `HTTPException` for business failures — it omits custom `problem_type` URIs and structured extensions that the frontend depends on |
| **No direct schema edits without batch mode** | Don't disable `render_as_batch=True` in `migrations/env.py` — SQLite cannot alter or drop columns in place and fails migrations without table batch recreation |

## Reference

| Package | Owns | May import |
|---------|------|------------|
| `helpdesk.core` | Settings, SQLite engine and `write_transaction`, Problem Details handlers | Standard library and third-party packages only |
| `helpdesk.features.*` | Domain models, repositories, services, schemas and routers | `helpdesk.core`, plus another feature's models and service only |
| `helpdesk.main` | `create_app()` factory, lifespan, CORS and `/health` | `helpdesk.core` and feature routers |
| `helpdesk.startup` | Pre-migration `VACUUM INTO` backup and `alembic upgrade head` | `helpdesk.core.settings` and Alembic |
| `helpdesk.contract` | Deterministic OpenAPI export to `contract/openapi.json` | `helpdesk.core.settings` and `helpdesk.main` |

## Patterns

### ✅ Correct

```python
def create_app(settings: Settings | None = None) -> FastAPI:
    resolved_settings = settings or Settings()
    database = open_database(resolved_settings.database_url)

    @asynccontextmanager
    async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
        yield
        await database.dispose()

    app = FastAPI(title="Helpdesk API", version="0.1.0", lifespan=lifespan)
    app.state.settings = resolved_settings
    app.state.database = database

    register_error_handlers(app)
    _register_health_route(app)

    return app
```

### 🚫 Wrong

```python
from helpdesk.core.database import open_database
from helpdesk.core.settings import Settings

settings = Settings()
database = open_database(settings.database_url)
app = FastAPI()
```

> Constructing settings and the database at module import time crashes contract export and tests whenever `HELPDESK_SESSION_SECRET` is unset, and shares one SQLite connection pool across unrelated tests.
