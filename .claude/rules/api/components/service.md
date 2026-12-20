---
paths:
  - "api/src/helpdesk/features/*/service.py"
---

# Service

## Purpose

> Governs domain service classes under each feature's `service.py`. Services hold business rules, own write transactions and translate ORM entities into response schemas so routers stay thin and seed scripts or tests can call the same logic without HTTP. Good services receive the session and settings through their constructor, wrap every mutation in `write_transaction()`, raise `DomainError` subclasses on business failures and keep slow CPU work outside database locks. This rule does not apply to routers, query repositories or core infrastructure modules.

## Rules

### ✅ Do

| Rule | Directive |
|------|-----------|
| **Own every write transaction** | Wrap database mutations in `async with write_transaction(self._session):` — taking the write lock up front lets concurrent writes queue up instead of failing midway with `SQLITE_BUSY_SNAPSHOT` |
| **Keep CPU-heavy work outside the write lock** | Run Argon2id hashing via `asyncio.to_thread()` before entering `write_transaction()` — holding SQLite's single writer lock during password hashing stalls every concurrent write |
| **Receive dependencies in `__init__`** | Accept `session: AsyncSession` (and `settings: Settings` when needed) in the constructor and expose a small `Depends` provider — building sessions inside a service breaks test isolation and `dependency_overrides` |
| **Return Pydantic schemas, not ORM rows** | Convert loaded or inserted entities with `UserProfile.model_validate(user)` before returning — leaking ORM rows exposes `password_hash` and risks async lazy-load crashes |
| **Raise specific `DomainError` subclasses** | Signal conflicts, missing records and auth failures by raising `EmailTakenError`, `NotFoundError` or `NotAuthenticatedError` — one handler maps every subclass to RFC 9457 Problem Details |

### 🚫 Don't

| Rule | Directive |
|------|-----------|
| **No HTTP objects in services** | Don't accept `Request` or `Response`, set cookies or raise `HTTPException` inside a service — services must remain callable from tests and seed scripts where no HTTP context exists |
| **No raw queries in services** | Don't write SQLAlchemy `select()` or `update()` statements directly in a service; delegate them to the feature's repository — mixing queries with business rules duplicates filters and muddies the transaction story |
| **No cross-feature repository imports** | Don't import another feature's `repository.py` or `router.py`; talk to another feature only through its service or models — reaching into another feature's queries breaks slice boundaries |

## Patterns

### ✅ Correct

```python
class AuthService:
    def __init__(self, session: AsyncSession, settings: Settings) -> None:
        self._session = session
        self._settings = settings
        self._users = UserRepository(session)

    async def register(self, registration: Registration) -> UserProfile:
        normalized_email = registration.email.lower()
        password_hash = await asyncio.to_thread(hash_password, registration.password)

        user = await self._create_employee(normalized_email, registration.name, password_hash)

        return UserProfile.model_validate(user)

    async def _create_employee(self, email: str, name: str, password_hash: str) -> User:
        try:
            async with write_transaction(self._session):
                existing = await self._users.find_by_email(email)
                if existing is not None:
                    raise EmailTakenError()

                return await self._users.add(
                    email=email,
                    name=name,
                    password_hash=password_hash,
                    role=Role.EMPLOYEE,
                )
        except IntegrityError as error:
            raise EmailTakenError() from error
```

### 🚫 Wrong

```python
class AuthService:
    async def register(self, registration: Registration, response: Response) -> User:
        async with write_transaction(self._session):
            password_hash = hash_password(registration.password)
            existing = await self._session.scalar(select(User).where(User.email == registration.email))
            if existing:
                raise HTTPException(status_code=409, detail="Email taken")
            user = User(email=registration.email, name=registration.name, password_hash=password_hash, role=Role.EMPLOYEE)
            self._session.add(user)

        set_session_cookie(response, Principal(user_id=user.id, role=user.role), self._settings)
        return user
```

> Hashing synchronously inside `write_transaction()` blocks the event loop and holds SQLite's write lock during Argon2id; skipping `.lower()` permits case-variant duplicate accounts; raising `HTTPException` drops the `/problems/email-taken` type URI; touching `Response` couples the service to HTTP; and returning the ORM `User` risks exposing `password_hash`.
