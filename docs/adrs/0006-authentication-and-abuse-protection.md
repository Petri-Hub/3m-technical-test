# ADR-0006: Authentication, input handling and rate limiting

**Status:** ✅ Accepted · **Date:** 2026-12-19

## 🎯 In short

> Helpdesk uses email-and-password accounts with Argon2id hashes, stateless 8-hour `HS256` JWT sessions in `HttpOnly; SameSite=Strict` cookies, strict CORS plus `Origin` header checks on every mutation, and in-memory rate limits across all auth endpoints. Demo sign-in is off by default in code and enabled only via `DEMO_MODE=true` in Docker Compose, `.env.example` and the hosted demo.

## 🧭 Context

The brief does not require authentication, yet it gives employees and support agents distinct permissions for submitting, listing and updating tickets, and requires an audit trail of who changed each ticket's status. The SPA and API live on sibling subdomains of `petri.zip` (see the [hosting decision](0009-hosting-and-delivery.md)) — cross-origin, same-site — inside a small internal deployment with no external compliance regime.

## ✅ Decision

### Accounts and demo mode

- **Email and password accounts.** Self-registration creates `EMPLOYEE` accounts only; `SUPPORT` accounts come from the seed command.
- **Controlled demo mode.** `DEMO_MODE=true` enables `POST /api/v1/auth/demo-sign-in` for one-click sign-in as a seeded demo employee or support agent, keeping passwords out of the repository. Demo mode is **off by default in code**, and **on** in Docker Compose, `.env.example` and the hosted demo.

### Passwords and sessions

```mermaid
sequenceDiagram
    participant Browser as Browser<br/>(helpdesk-web.petri.zip)
    participant API as API<br/>(helpdesk-api.petri.zip)

    Browser->>API: POST /api/v1/auth/login (Origin: https://helpdesk-web.petri.zip)
    API->>API: Check Origin and rate limit, verify Argon2id hash
    API-->>Browser: 200 OK + Set-Cookie (HttpOnly, Secure, SameSite=Strict)
    Browser->>API: GET /api/v1/tickets (credentials: "include", cookie attached)
    API->>API: Decode JWT into Principal (no database lookup)
    API-->>Browser: 200 OK + CORS allowing only frontend origin with credentials
```

- **Argon2id hashing.** Passwords are hashed through `pwdlib` using OWASP's parameters (19 MiB memory, 2 iterations, parallelism 1) with an embedded random salt per hash. Password policy follows NIST SP 800-63B: 12 to 128 characters, no composition rules.
- **Stateless JWT cookie.** An `HS256` token (secret from environment, 8-hour expiry, carrying `sub`, `role`, `iat`, `exp`) travels in a cookie set by the API: `HttpOnly; SameSite=Strict; Path=/` with no `Domain` attribute. The `Secure` flag is controlled by `COOKIE_SECURE` (`true` by default; `false` only for local HTTP development).
- **Same-site cross-origin requests.** Because `SameSite` scopes to the registrable site rather than the origin, the browser sends the cookie from `helpdesk-web.petri.zip` to `helpdesk-api.petri.zip`. The SPA uses `credentials: "include"`, CORS permits only the frontend origin with credentials, and `EventSource` connects with `withCredentials: true`.
- **CSRF and `Origin` enforcement.** `SameSite=Strict` blocks cross-site requests. To protect against sibling-subdomain requests and bodyless mutations such as logout (which bypass CORS preflight), every state-changing request (`POST`, `PUT`, `PATCH`, `DELETE`) must carry an `Origin` header matching the configured frontend origin or receive `403`. JSON endpoints also require `application/json`.
- **No revocation list.** A stolen token remains valid until expiry, which is mitigated by `HttpOnly` storage and 8-hour lifetimes. Revocation by `jti` and refresh tokens are deferred to Later in [ROADMAP.md](../ROADMAP.md).

### Authorization, input validation and rate limits

- **Dependency-driven authorization.** FastAPI dependencies decode the JWT into a `Principal` without hitting the database (see [Feature slices](0007-feature-sliced-architecture.md)). Employees view only their own tickets; both roles may create tickets; support agents view all tickets and perform transitions.
- **Strict input handling.** Every request schema sets `extra="forbid"`, trims strings and enforces length limits (title 3–120 characters, description 1–5000). Categories, priorities, statuses, sort fields and filters are enums, request bodies have a size cap, server-owned fields are never read from clients, SQL runs strictly through bound ORM parameters, errors use RFC 9457 Problem Details (`application/problem+json`), and the UI renders ticket text as plain text, never HTML.
- **Bounded in-memory rate limiting.** `limits` behind a FastAPI dependency caps `POST /api/v1/auth/login`, `POST /api/v1/auth/register` and `POST /api/v1/auth/demo-sign-in` at about five attempts per minute per IP address and per email. The in-memory store expires keys automatically so memory stays bounded. Uvicorn trusts `X-Forwarded-For` only from the reverse proxy in front of it so users do not share the proxy's IP bucket.

> [!NOTE]
> **Post-quantum posture.** Argon2id and `HS256` are symmetric constructions that quantum algorithms weaken only by a square root (Grover). The exposed parts would be RSA or elliptic-curve signatures, which we do not use, and TLS, which browsers already protect with hybrid post-quantum key exchange.

## ⚖️ Consequences

- ✅ Zero session-store lookups per request, tokens invisible to injected scripts and no hardcoded demo passwords in source control.
- ✅ Validation rules live in Pydantic schemas so OpenAPI and generated frontend Zod validators enforce identical limits.
- ✅ `Origin` verification closes the preflight gap on bodyless endpoints like logout.
- ⚠️ Tokens cannot be revoked before their 8-hour expiry.
- ⚠️ Cookie auth requires both apps under one registrable domain; unrelated domains (such as `github.io` and a separate API domain) would force Bearer tokens in `localStorage`.
- ⚠️ In-memory rate limits reset when the API container restarts.

## 🔀 Alternatives

| Option | Why not |
|---|---|
| **Server-side sessions** | Supports immediate revocation, but adds a session table or Redis lookup to every request; reasonable next step, not needed for this prototype. |
| **Bearer token in `localStorage`** | Works across unrelated domains, but scripts can steal it on XSS and `EventSource` cannot attach custom `Authorization` headers. |
| **OAuth / OIDC identity provider** | Right for an enterprise deployment with SSO, but unnecessary external infrastructure for a self-contained prototype. |
| **bcrypt** | Still acceptable, but not OWASP's first choice and carries a 72-byte input truncation limit. |

## 🔗 Related

- [API.md](../API.md) — Auth endpoints, cookie headers, `Origin` check and Problem Details types.
- [0002-sqlite-single-instance.md](0002-sqlite-single-instance.md) — Single-instance assumption behind in-memory rate limiting.
- [0007-feature-sliced-architecture.md](0007-feature-sliced-architecture.md) — Stateless `Principal` dependencies in `core/security.py`.
- [0009-hosting-and-delivery.md](0009-hosting-and-delivery.md) — Same-site subdomain topology enabling cookie auth.
