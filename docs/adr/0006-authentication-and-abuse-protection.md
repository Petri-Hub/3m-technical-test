# ADR-0006: Authentication, input handling and rate limiting

- Status: Accepted
- Date: 2026-12-19

## Context

The brief doesn't require authentication, but it gives employees and support agents different powers (FR-1, FR-2, FR-4), and the status history needs to know who did what. The frontend and the API sit on two subdomains of one registrable domain ([ADR-0009](0009-hosting-and-delivery.md)), so they are cross-origin but same-site. The app is internal and small, with no compliance regime behind it.

## Decision

**Accounts**

- Email and password. Self-registration creates `EMPLOYEE` accounts only. `SUPPORT` accounts come from a seed command.
- On the hosted demo, `DEMO_MODE=true` adds one-click sign-in as a seeded demo employee or demo agent, so reviewers need no password and none appears in the repository. It is off by default.

**Passwords**

- Hashed with **Argon2id** through `pwdlib`, using OWASP's parameters: 19 MiB of memory, 2 iterations, parallelism 1. The library generates a random salt per hash and stores it inside the hash string.
- Policy follows NIST SP 800-63B: at least 12 characters, at most 128, and no composition rules.

**Sessions**

- A stateless **JWT signed with HS256**. The secret comes from the environment, the token expires after **8 hours** (one work shift) and it carries `sub`, `role`, `iat` and `exp`.
- It travels in a cookie set by the API: `HttpOnly; Secure; SameSite=Strict; Path=/`, with no `Domain` attribute. JavaScript can't read it, and other sites never send it.
- The browser still sends it from the app subdomain to the API subdomain, because SameSite is about the site, not the origin. The client calls with `credentials: "include"`, CORS allows exactly the app's origin with credentials, and `EventSource` connects with `withCredentials`.
- **CSRF:** SameSite=Strict blocks other sites. Sibling subdomains are same-site, so every mutation accepts only `application/json`, which forces a CORS preflight that only the app's origin passes.
- **No revocation list.** A token copied out of the browser stays valid until it expires, which is hard to do with an httpOnly cookie. Revocation by `jti` and short-lived tokens with refresh are listed under Later in the roadmap.

**Authorization** runs in FastAPI dependencies. Employees see and create only their own tickets. Support agents see every ticket and are the only ones who change status.

**Input handling**

- Every request model sets `extra="forbid"`, so unknown fields are rejected and a client can't set `status`, `reporter_id` or timestamps.
- Strings are trimmed and length-capped: title 3–120 characters, description 1–5000.
- Category, priority, status, sort and filter values are enums. Request bodies have a size cap.
- Fields the server owns (reporter, initial status, timestamps in UTC) are never read from the client.
- Queries go through the ORM with bound parameters only.
- Errors use RFC 9457 Problem Details (`application/problem+json`), with a stable `type` per error kind.
- The UI renders ticket text as plain text and never as HTML.

**Rate limiting** runs in memory on the login and registration routes, about five attempts per minute per IP address and per email. The `limits` library sits behind a FastAPI dependency, which works because there is a single instance ([ADR-0002](0002-sqlite-single-instance.md)). Uvicorn trusts `X-Forwarded-For` only from the reverse proxy in front of it. Otherwise every user would share the proxy's IP address and its limit.

**About quantum computing**

- Shor's algorithm threatens public-key cryptography: RSA and elliptic curves, used for key exchange and signatures.
- Password hashes face only Grover's algorithm, a square-root speedup on brute force that a slow, memory-hard function like Argon2id absorbs. bcrypt isn't broken either. Argon2id is simply OWASP's first choice, being memory-hard and free of bcrypt's 72-byte input limit.
- In this stack, quantum matters for TLS, where browsers already negotiate hybrid post-quantum key exchange, and for token signing. HS256 is symmetric and keeps 128-bit security against Grover with a 256-bit secret, while RS256 or ES256 would be the exposed choice.

## Consequences

- \+ No session store, no token readable by injected scripts, and no password anywhere in the repository.
- \+ Validation lives in the request models, so the OpenAPI document and the generated frontend client describe the same limits.
- − A token can't be revoked before it expires.
- − Cookie auth needs both apps on one registrable domain. Default URLs on two different sites, such as `github.io` and a host's own domain, would force a Bearer token kept in `localStorage`.
- − Rate limits reset when the process restarts.

## Alternatives

- **Server-side sessions:** revocable, but they need a store and a lookup on every request. That's a reasonable next step, but not needed for an internal prototype.
- **A Bearer token in `localStorage`:** works across any two sites, but injected scripts can read it, and `EventSource` can't send headers, so SSE would need a fetch-based client.
- **OAuth or OIDC through an identity provider:** right for a real 3M-scale deployment with single sign-on, but out of reach for a self-contained prototype.
- **bcrypt:** still acceptable, but not OWASP's first choice.
