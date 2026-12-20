---
paths:
  - "api/src/helpdesk/core/security.py"
  - "api/src/helpdesk/core/rate_limit.py"
  - "api/src/helpdesk/features/auth/*.py"
  - "api/src/helpdesk/main.py"
---

# Security

## Purpose

> Governs password hashing, session cookies, JWT handling, `Origin` verification, auth rate limiting and demo mode across the Helpdesk API. Because the SPA and API run on sibling subdomains with cookie authentication, every boundary check (cookie flags, CORS, `Origin`, rate limits and generic auth failures) must hold together without gaps. Applies to `core/security.py`, `core/rate_limit.py`, the `auth` feature and middleware/router wiring in `main.py`; ticket workflow authorization rules live in the tickets feature.

## Rules

### ✅ Do

| Rule | Directive |
|------|-----------|
| **Hash passwords with OWASP Argon2id parameters** | Hash and verify passwords exclusively through `features/auth/passwords.py` (`memory_cost=19456`, `time_cost=2`, `parallelism=1`) — weaker settings or plain hashes expose accounts if the SQLite file leaks |
| **Set the exact session cookie flags** | Issue and clear `helpdesk_session` through `set_session_cookie()` and `clear_session_cookie()` with `HttpOnly`, `SameSite=strict`, `Path=/`, `Max-Age=28800`, `Secure=settings.cookie_secure` and no `Domain` — missing flags expose the token to XSS, CSRF or sibling subdomains |
| **Enforce `Origin` once at the API router boundary** | Mount `auth_router` and `tickets_router` with `dependencies=[Depends(require_valid_origin)]` so every `POST`, `PUT`, `PATCH` and `DELETE` matches `settings.frontend_origin` — per-route checks are easy to forget and leave bodyless mutations like `/auth/logout` open to CSRF |
| **Rate-limit every auth entry point by IP and email** | Apply `RateLimiter.enforce()` behind FastAPI dependencies on `/auth/register`, `/auth/login` and `/auth/demo-sign-in` at 5 attempts per minute per client IP and per normalized email — IP-only limits miss distributed credential stuffing, while email-only limits allow spraying across many addresses |
| **Return one generic `401` on bad credentials** | Answer wrong email and wrong password with the same `NotAuthenticatedError("Invalid email or password")` after running Argon2id verification (including a dummy check on unknown emails) — distinct messages or fast misses reveal which emails are registered |
| **Keep demo sign-in disabled unless `demo_mode` is on** | Reject `POST /api/v1/auth/demo-sign-in` with `404` `/problems/not-found` whenever `settings.demo_mode` is `False`, and look up demo users by `DEMO_EMPLOYEE_EMAIL` / `DEMO_SUPPORT_EMAIL` — hardcoded demo passwords or default-on demo access compromise production deployments |

### 🚫 Don't

| Rule | Directive |
|------|-----------|
| **No trusting raw `X-Forwarded-For` in app code** | Don't read `X-Forwarded-For` directly when computing rate-limit keys; read `request.client.host` via `client_ip()` — attackers can spoof `X-Forwarded-For` to bypass IP limits, whereas Uvicorn rewrites `request.client` only for trusted proxies in `forwarded_allow_ips` |
| **No module-level mutable rate-limit state** | Don't keep a global `MemoryStorage` singleton at import time; store `RateLimiter` on `app.state` in `create_app()` — global limiters leak counters between tests and prevent clean app isolation |
| **No weakening checks for tests** | Don't disable `Origin` verification, cookie flags, rate limits or role checks in test mode — pass the configured `Origin` header and distinct `ASGITransport` clients in tests so security code runs unmodified |

## Reference

| Control | Implementation | Failure response |
|---------|----------------|------------------|
| Password hashing | `pwdlib` Argon2id (`19 MiB`, `t=2`, `p=1`) in `features/auth/passwords.py` | `401` `/problems/unauthenticated` |
| Session cookie | `helpdesk_session`, HS256 JWT (`8h`), `HttpOnly; SameSite=Strict; Path=/`, no `Domain` | `401` `/problems/unauthenticated` |
| Origin check | `require_valid_origin` on `/api/v1` routers for `POST`/`PUT`/`PATCH`/`DELETE` | `403` `/problems/forbidden` |
| Auth rate limit | `limits.aio` `MovingWindowRateLimiter` + `MemoryStorage` (`5/min` per IP & email) | `429` `/problems/rate-limited` |
| Demo sign-in | Gated by `settings.demo_mode` (default `False`), looks up `DEMO_EMAILS[role]` | `404` `/problems/not-found` |

## Patterns

### ✅ Correct

```python
def require_valid_origin(request: Request, settings: AppSettings) -> None:
    if request.method.upper() not in _STATE_CHANGING_METHODS:
        return

    origin = request.headers.get("origin")
    if origin != settings.frontend_origin:
        raise ForbiddenError("Invalid or missing Origin header")
```

### 🚫 Wrong

```python
def client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"
```

> Any caller can send a different forged `X-Forwarded-For` header on every request, completely bypassing the per-IP rate limit on login, registration and demo sign-in.
