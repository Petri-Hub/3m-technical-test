---
paths:
  - "api/**"
---

# Nomenclature

## Purpose

> Defines the naming conventions for modules, classes, functions, environment variables, OpenAPI operation ids and tests in the Helpdesk API. Consistent domain vocabulary keeps Python code, the exported OpenAPI contract and the generated TypeScript hooks aligned without translation layers. Applies to every Python file, migration and test in the API package.

## Rules

### ✅ Do

| Rule | Directive |
|------|-----------|
| **Name after the domain** | Use whole domain words from `docs/GLOSSARY.md` (`ticket`, `reporter`, `assignee`, `claim`, `transition`, `principal`) — abbreviations force readers to decode local shorthand |
| **Prefix every env variable with `HELPDESK_`** | Declare all runtime configuration on `Settings` with `env_prefix="HELPDESK_"` — unprefixed names collide with container and CI environment variables |
| **Set camelCase `operation_id` on every route** | Give each FastAPI route an explicit `operation_id` such as `"health"` or `"transitionTicket"` — Orval derives frontend hook names directly from `operation_id` and falls back to noisy path-based names when it is missing |
| **Name domain exceptions after the condition, ending in `Error`** | Subclass `DomainError` with names such as `ServiceUnavailableError` or `VersionConflictError` — the suffix tells a reader at once that the name can be raised, and ruff's `N818` fails the build without it |
| **Use `/problems/<kebab-case>` type URIs** | Assign every `DomainError` and HTTP problem handler a stable `/problems/<slug>` URI — the frontend branches on `type` rather than parsing human-readable titles |
| **Write test names as behavioral sentences** | Name every pytest function `test_<subject>_<behavior>` such as `test_health_returns_ok_when_database_is_reachable` — failing CI output immediately states which behavior broke |

### 🚫 Don't

| Rule | Directive |
|------|-----------|
| **No generic bucket names** | Don't create modules or helpers named `utils.py`, `helpers.py` or `common.py` — vague containers accumulate unrelated code and hide feature boundaries |
| **No leaky technical prefixes in contracts** | Don't expose SQLite or ORM terminology in Pydantic response schemas or OpenAPI `operation_id` values — storage choices stay behind the HTTP contract |
| **No real personal data in fixtures or examples** | Don't place real names, emails or secrets in `.env.example`, tests or seed builders — tracked files are public and must carry invented placeholders only |

## Reference

| Concept | Convention | Example in codebase |
|---------|------------|---------------------|
| Environment variables | `HELPDESK_<UPPER_SNAKE>` | `HELPDESK_DATABASE_PATH`, `HELPDESK_SESSION_SECRET` |
| OpenAPI `operation_id` | `camelCase` verb-noun or noun | `operation_id="health"` |
| Problem Details `type` | `/problems/<kebab-case>` | `/problems/service-unavailable`, `/problems/validation-error` |
| Domain exceptions | `PascalCase` condition ending in `Error` | `ServiceUnavailableError(DomainError)` |
| Module-private helpers | Leading underscore `snake_case` | `_configure_sqlite_connection`, `_begin_sqlite_transaction` |
| Tests | `test_<behavior_sentence>` | `test_write_transaction_serializes_concurrent_read_then_write_updates` |

## Patterns

### ✅ Correct

```python
class ServiceUnavailableError(DomainError):
    status = 503
    problem_type = "/problems/service-unavailable"
    title = "Service unavailable"
```

### 🚫 Wrong

```python
class DbErr(Exception):
    status = 503
    type = "db_err"
```

> Abbreviated names obscure intent, skipping `DomainError` bypasses the Problem Details handler, and an underscore slug breaks the `/problems/<kebab-case>` URI convention expected by clients.
