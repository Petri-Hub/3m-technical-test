---
paths:
  - "api/src/helpdesk/features/*/repository.py"
---

# Repository

## Purpose

> Governs database query classes under each feature's `repository.py`. Repositories isolate SQLAlchemy statements behind small domain-named methods so services read like business prose and queries stay easy to index and test. Good repositories take an `AsyncSession`, run bound ORM queries, flush newly inserted rows when an id is needed and leave transaction boundaries and business rules to the calling service. This rule does not apply to services, ORM models or Alembic migrations.

## Rules

### ✅ Do

| Rule | Directive |
|------|-----------|
| **Accept `AsyncSession` in `__init__`** | Store a single `self._session: AsyncSession` provided by the caller — opening sessions inside a repository splits one logical operation across separate transactions |
| **Flush inserts, never commit** | Call `await self._session.flush()` after `self._session.add(...)` when the caller needs the generated primary key — committing inside a repository breaks atomic multi-step transactions owned by the service |
| **Use bound ORM statements** | Build queries with `select(...)`, `update(...)` and `self._session.get(...)` — string-formatted SQL opens injection holes and bypasses SQLAlchemy type adapters like `UtcDateTime` |
| **Return `None` when a lookup misses** | Return `Model | None` from `find_*` methods and let the service decide which `DomainError` to raise — the same missing row can mean `401` on sign-in or `404` on demo lookup |
| **Load relationships explicitly** | Attach `selectinload(...)` or `joinedload(...)` whenever the caller needs related rows — every model sets `lazy="raise"`, so unloaded relationships fail loudly at runtime |

### 🚫 Don't

| Rule | Directive |
|------|-----------|
| **No transaction management in repositories** | Don't call `write_transaction()`, `session.begin()`, `commit()` or `rollback()` inside a repository — services own the transaction boundary so multiple repository calls stay atomic |
| **No business rules or HTTP errors** | Don't check roles, normalize emails, verify passwords or raise `DomainError` in a repository — scattering rules between repositories and services makes behavior hard to trace |
| **No generic base repository** | Don't introduce an abstract `BaseRepository[T]` or catch-all CRUD base class — each feature only needs a handful of explicit queries, and speculative base classes hide real query shapes |

## Patterns

### ✅ Correct

```python
class UserRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def find_by_id(self, user_id: int) -> User | None:
        return await self._session.get(User, user_id)

    async def find_by_email(self, email: str) -> User | None:
        statement = select(User).where(User.email == email)
        result = await self._session.execute(statement)

        return result.scalar_one_or_none()

    async def add(self, *, email: str, name: str, password_hash: str, role: Role) -> User:
        user = User(
            email=email,
            name=name,
            password_hash=password_hash,
            role=role,
        )
        self._session.add(user)
        await self._session.flush()

        return user
```

### 🚫 Wrong

```python
class UserRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def get_by_email(self, email: str) -> User:
        result = await self._session.execute(select(User).where(User.email == email.lower()))
        user = result.scalar_one_or_none()
        if user is None:
            raise NotFoundError("User not found")
        return user

    async def create(self, user: User) -> User:
        self._session.add(user)
        await self._session.commit()
        return user
```

> Raising `NotFoundError` inside the lookup forces sign-in to return `404` instead of a generic `401`, and calling `commit()` inside `create()` prematurely closes a transaction that a service may still need to roll back.
