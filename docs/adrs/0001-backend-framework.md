# ADR-0001: FastAPI, SQLAlchemy and Pydantic on Python 3.14

**Status:** ✅ Accepted · **Date:** 2026-12-19

## 🎯 In short

We build the API with FastAPI, SQLAlchemy 2, Alembic and Pydantic v2 on Python 3.14, served by Uvicorn. This stack produces the OpenAPI 3.1 contract directly from typed request and response models while handling long-lived SSE connections asynchronously in a single process.

## 🧭 Context

The brief permits FastAPI, Flask or Django (TR-2). The backend must enforce strict input validation, export an OpenAPI schema that generates the frontend client, and hold many idle Server-Sent Events connections open without unnecessary framework overhead.

## ✅ Decision

- **FastAPI on Python 3.14, served by Uvicorn.** Python 3.14 is the current stable line with full prebuilt wheel support across every dependency.
- **SQLAlchemy 2 with async sessions.** Typed `Mapped[...]` models run over `aiosqlite`. Relationships default to `lazy="raise"`, forcing explicit loading so there are no hidden queries, N+1 loops or async lazy-load failures.
- **Alembic in batch mode.** Migrations run with batch mode enabled because SQLite rebuilds tables when altering columns or constraints.
- **Separate Pydantic v2 contract models.** Request and response schemas live apart from SQLAlchemy ORM models because the HTTP contract and storage schema evolve for different reasons.
- **Built-in SSE support.** Live updates use FastAPI's `fastapi.sse.EventSourceResponse` with no third-party SSE package.

## ⚖️ Consequences

- ✅ Validation, serialization and the OpenAPI 3.1 document all derive from one set of Python type annotations.
- ✅ ASGI holds many idle SSE connections open in one process at negligible memory and CPU cost.
- ✅ Decoupling Pydantic models from ORM tables stops storage refactors from leaking into the API contract.
- ⚠️ FastAPI enforces no directory layout; we supply and lint our own feature boundaries.
- ⚠️ Async SQLAlchemy has sharp edges; `lazy="raise"` turns them into loud test failures instead of silent runtime bugs.
- ⚠️ No built-in admin panel such as Django's.

## 🔀 Alternatives

| Option | Why not |
|---|---|
| **Django (DRF or Django Ninja)** | Built-in auth, ORM, migrations and admin add weight this app does not need; OpenAPI requires add-ons and SSE requires ASGI plus extra wiring. |
| **Flask** | Minimal, but WSGI ties a worker thread to every open SSE stream, and validation and OpenAPI rely on separate extensions. |
| **SQLModel** | Sharing one class between table and API schema reduces boilerplate but couples storage layout directly to the HTTP contract. |
| **Python 3.15** | Only two months old; nothing in it justifies wheel-compatibility risk under a tight deadline. |

## 🔗 Related

- [Architecture](../ARCHITECTURE.md) — backend stack overview and quality gates.
- [ADR-0004](0004-concurrency-and-live-updates.md) — SSE streaming requirements.
- [ADR-0007](0007-feature-sliced-architecture.md) — enforced feature layout for FastAPI.
- [ADR-0008](0008-frontend-stack-and-api-contract.md) — OpenAPI-to-Orval client generation.
