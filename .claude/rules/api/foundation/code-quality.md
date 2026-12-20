---
paths:
  - "api/**"
---

# Code Quality

## Purpose

> Sets the readability, typing, error-handling and tooling standards for Python code in the Helpdesk API. Keeping functions small, strictly typed and verified by automated gates lets reviewers focus on domain behavior rather than style or hidden runtime failures. Applies to all source files, migrations and tests in the API package.

## Rules

### ✅ Do

| Rule | Directive |
|------|-----------|
| **Type every signature strictly** | Annotate all parameters and return types so `mypy --strict` passes with zero errors — untyped signatures hide contract drift until runtime |
| **Order functions from the top down** | Place callers above the functions they call, so a module reads like a story that deepens step by step (Clean Code's stepdown rule) — a module ordered by dependency makes the reader start from details before knowing what they are for |
| **Separate function steps into paragraphs** | Group each logical step in a function with a blank line and extract interrupting guards or formatting into named helpers — dense blocks hide control flow and make bugs hard to spot |
| **Fan-outs call only named steps** | When a function runs several actions in a row, extract raw library or method calls into functions named after what they do, as `create_app()` does with `_allow_requests_from()` and `_include_routers()`, and leave a call that already is a well-named function as it is without wrapping it — mixing raw calls with named steps forces the reader to switch levels of detail, while thin wrappers add noise |
| **Name compound checks as `TypeGuard` helpers** | Move an `isinstance` check joined with another condition into a private predicate named after what it asks, such as `_is_location_path(location)` returning `TypeGuard[Sequence[object]]`, so the guard reads `if not _is_location_path(location): return` — inline `isinstance` chains make the reader decode the check before learning what it means |
| **Return early on guards** | Handle missing or invalid preconditions at the top of a function instead of nesting `if`/`else` blocks — deep nesting multiplies the state a reader must hold in mind |
| **Justify inline suppressions on the same line** | Add a concrete reason on the same line whenever a `# type: ignore[...]` or `# noqa: ...` comment is unavoidable — bare suppressions mask regressions when libraries change |
| **Keep secrets in `SecretStr`** | Represent credentials and signing keys with Pydantic's `SecretStr` on `Settings` — plain `str` fields leak secret values into reprs, tracebacks and debug logs |
| **Clean up resources deterministically** | Close SQLite connections in `try`/`finally` blocks and dispose async engines in FastAPI's lifespan — leaked connections hold WAL locks and stall concurrent writes |

### 🚫 Don't

| Rule | Directive |
|------|-----------|
| **No speculative abstractions** | Don't add base repositories, unused protocols or unrequested options — dead indirection slows down every change and contradicts `docs/BLUEPRINT.md` |
| **No comments that restate code** | Don't comment what a line does; comment only a non-obvious why such as a driver workaround — redundant comments go stale faster than the code they describe |
| **No mocking our own database in integration tests** | Don't mock SQLAlchemy sessions or SQLite in `api/tests/integration/` — mocks hide pragma, WAL, locking and Alembic failures that only a real SQLite file catches |
| **No unformatted or untested commits** | Don't skip `make check` before committing — ruff formatting, ruff lint, strict mypy, `import-linter`, OpenAPI drift and the 80% coverage floor are mandatory gates |

## Reference

| Gate | Command | Enforces |
|------|---------|----------|
| Format | `uv run ruff format --check src tests migrations` | 100-column layout on Python 3.14 |
| Lint | `uv run ruff check src tests migrations` | `E, F, I, B, UP, SIM, RUF, N, ASYNC, PT` |
| Types | `uv run mypy src tests` | Strict static typing with `pydantic.mypy` |
| Boundaries | `uv run lint-imports` | `helpdesk.core` never imports `helpdesk.features` |
| Contract | `make check` diff against `contract/openapi.json` | Zero drift between routes and exported OpenAPI |
| Tests | `uv run pytest --cov` | Real SQLite behavior and 80% coverage floor |

## Patterns

### ✅ Correct

```python
def backup_database(database_path: Path) -> Path | None:
    if not database_path.exists():
        return None

    backups_dir = database_path.parent / "backups"
    backups_dir.mkdir(parents=True, exist_ok=True)

    timestamp = datetime.now(UTC).strftime("%Y%m%dT%H%M%SZ")
    backup_path = backups_dir / f"helpdesk-{timestamp}.db"

    connection = sqlite3.connect(database_path)
    try:
        connection.execute("VACUUM INTO ?", (str(backup_path),))
    finally:
        connection.close()

    return backup_path
```

### 🚫 Wrong

```python
def backup_database(database_path):
    # Check if the file exists
    if database_path.exists():
        # Connect and run vacuum
        conn = sqlite3.connect(database_path)
        conn.execute(f"VACUUM INTO '{database_path.parent}/backups/backup.db'")
        return True
    return False
```

> Untyped signatures fail `mypy --strict`, string interpolation breaks on paths containing quotes, omitting `finally: conn.close()` leaks the SQLite connection on error, and redundant comments restate the code instead of explaining why.
