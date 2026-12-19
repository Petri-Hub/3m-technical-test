# ADR-0001: FastAPI, SQLAlchemy and Pydantic on Python 3.14

- Status: Accepted
- Date: 2026-12-19

## Context

The brief allows FastAPI, Flask or Django (TR-2). The backend needs strict input validation, an OpenAPI contract the frontend client is generated from ([ADR-0008](0008-frontend-stack-and-api-contract.md)), and long-lived Server-Sent Events connections ([ADR-0004](0004-concurrency-and-live-updates.md)), with as little framework as possible.

## Decision

- **FastAPI** on **Python 3.14**, served by Uvicorn. Python 3.14 is the first version with `uuid.uuid7()` in the standard library ([ADR-0005](0005-identifiers-and-pagination.md)), and every dependency ships wheels for it.
- **SQLAlchemy 2** with typed `Mapped[...]` models and an async session over `aiosqlite`. Relationships default to `lazy="raise"`, so every load is explicit: no hidden queries, no N+1, no async lazy-load errors.
- **Alembic** for migrations, in batch mode because SQLite rebuilds tables to alter them.
- **Pydantic v2** models for every request and response, kept apart from the ORM models. The API contract and the storage schema change for different reasons.
- SSE uses FastAPI's built-in `fastapi.sse.EventSourceResponse`, with no extra dependency.

## Consequences

- \+ Validation, serialization and the OpenAPI 3.1 document all come from the same type hints.
- \+ ASGI keeps many idle SSE connections open in one process at almost no cost.
- \+ The request and response models are the documented contract, so a storage refactor cannot leak into the API by accident.
- − FastAPI imposes no structure. We bring our own and enforce it ([ADR-0007](0007-feature-sliced-architecture.md)).
- − Async SQLAlchemy has sharp edges. `lazy="raise"` turns them into loud errors in tests instead of silent bugs.
- − No ready-made admin back office like Django's.

## Alternatives

- **Django**, with DRF or Django Ninja: auth, ORM, migrations and an admin come built in. It is heavier than this app needs, OpenAPI comes from add-ons, and SSE needs ASGI plus extra work.
- **Flask:** minimal, but WSGI ties a worker thread to every open SSE connection, and validation and OpenAPI come from separate extensions.
- **SQLModel:** one class for both the table and the schema means less code, but it couples the API contract to the storage schema, which is the coupling we want to avoid.
- **Python 3.15:** newer, but only two months old. Nothing in it is worth the wheel-compatibility risk under this deadline.
