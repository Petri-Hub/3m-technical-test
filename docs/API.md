# API specification

## 🎯 In short

> This document specifies the HTTP REST and Server-Sent Events contract between the React SPA and the FastAPI backend. Every business endpoint lives under `/api/v1`, uses integer ids, authenticates with an httpOnly JWT cookie and returns RFC 9457 Problem Details on error. FastAPI exports `contract/openapi.json` from the application routes and schemas as the machine-readable source of truth, and Orval generates the web client from it.

> [!NOTE]
> **Contract exported from code.** FastAPI exports `contract/openapi.json` and Orval generates the TypeScript client, TanStack Query hooks, Zod schemas and MSW handlers. CI fails whenever the exported contract and the routes drift.

## 🌐 Base URL and versioning

- **Versioned prefix.** All application routes live under `/api/v1`. Only `/health` sits at the root.
- **Same-site split origins.** In production, the SPA runs on `helpdesk-web.petri.zip` and calls the API on `helpdesk-api.petri.zip` (working names).
- **Backward compatibility during deploys.** API changes stay backward compatible within `/api/v1`, and the API always deploys before the frontend.

## 🔒 Authentication and browser security

- **Session cookie.** Successful registration, login or demo sign-in sets an `HS256` JWT (8-hour expiry, carrying `sub`, `role`, `iat`, `exp`) in a cookie: `HttpOnly; SameSite=Strict; Path=/` with no `Domain` attribute. The `Secure` flag comes from `COOKIE_SECURE` (`true` by default; `false` only for local HTTP).
- **Strict CORS.** The API allows credentials (`Access-Control-Allow-Credentials: true`) strictly for the configured frontend origin. The SPA sends `credentials: "include"` on `fetch` calls and `withCredentials: true` on `EventSource`.
- **Origin verification on mutations.** Every `POST`, `PUT`, `PATCH` and `DELETE` request must send an `Origin` header matching the frontend origin or receive `403`. This protects bodyless endpoints such as `POST /api/v1/auth/logout` that skip CORS preflight.
- **Rate limiting.** `POST /api/v1/auth/register`, `POST /api/v1/auth/login` and `POST /api/v1/auth/demo-sign-in` are rate-limited in memory to about five attempts per minute per IP address and per email, with automatic key expiry.
- **Password policy.** Registration (`POST /api/v1/auth/register`) requires passwords of 12 to 128 characters containing at least one uppercase letter, one lowercase letter, one number and one special character (anything other than a letter or a digit). Sign-in (`POST /api/v1/auth/login`) does not enforce this policy so existing accounts keep working.
- **Strict request models.** Every JSON body uses Pydantic `extra="forbid"` so clients cannot inject server-owned fields like `status`, `reporter_id` or timestamps.

## 🌐 Endpoints

| Method | Path | Who | Purpose | Success | Errors |
|---|---|---|---|---|---|
| `POST` | `/api/v1/auth/register` | Anyone | Create an `EMPLOYEE` account and set session cookie | `201` | `403`, `409`, `422`, `429` |
| `POST` | `/api/v1/auth/login` | Anyone | Authenticate email and password and set session cookie | `200` | `401`, `403`, `422`, `429` |
| `POST` | `/api/v1/auth/logout` | Anyone | Clear the session cookie | `204` | `403` |
| `GET` | `/api/v1/auth/me` | Signed in | Return the authenticated user profile | `200` | `401` |
| `POST` | `/api/v1/auth/demo-sign-in` | Anyone (`DEMO_MODE=true`) | Sign in as a seeded demo employee or support agent | `200` | `403`, `404`, `422`, `429` |
| `GET` | `/api/v1/tickets` | Signed in | List tickets with filters, search, sort and pagination | `200` | `401`, `422` |
| `POST` | `/api/v1/tickets` | `EMPLOYEE` or `SUPPORT` | Create a ticket (caller becomes reporter, status `OPEN`) | `201` | `401`, `403`, `422` |
| `GET` | `/api/v1/tickets/{id}` | Reporter or `SUPPORT` | Fetch full ticket detail with chronological history | `200` | `401`, `403`, `404`, `422` |
| `PATCH` | `/api/v1/tickets/{id}` | Reporter (`OPEN` only) | Edit title, description, category or priority with optimistic lock `version` | `200` | `400`, `401`, `403`, `404`, `409`, `422` |
| `PATCH` | `/api/v1/tickets/{id}/classification` | `SUPPORT` (not `CLOSED`) | Reclassify category or priority with optimistic lock `version` | `200` | `400`, `401`, `403`, `404`, `409`, `422` |
| `POST` | `/api/v1/tickets/{id}/transitions` | `SUPPORT` | Transition status with optimistic lock `version` | `200` | `400`, `401`, `403`, `404`, `409`, `422` |
| `GET` | `/api/v1/events` | Signed in | Stream SSE ticket change notifications | `200` | `401` |
| `GET` | `/health` | Anyone | Liveness and SQLite connectivity check | `200` | `503` |

## 🗄️ Payloads and query parameters

### Listing tickets (`GET /api/v1/tickets`)

Employees always see only tickets where they are the reporter. Support agents see all tickets.

| Parameter | Type | Default | Rules |
|---|---|---|---|
| `status` | Repeatable enum | All | `OPEN`, `IN_PROGRESS`, `RESOLVED`, `CLOSED` |
| `category` | Repeatable enum | All | `IT`, `FACILITIES`, `HR`, `OTHER` |
| `priority` | Repeatable enum | All | `LOW`, `MEDIUM`, `HIGH`, `URGENT` |
| `search` | String | None | Trimmed, maximum 100 characters, empty ignored; case-insensitive substring match on `title` or `description`, plus exact `id` match for a number or `#<number>` |
| `sort` | Enum | `created` | `created` (orders by `id`) or `priority` (orders by `priority, id`), with `id` breaking ties |
| `order` | Enum | `desc` | `desc` or `asc`; applies the same direction to every key in the ordering |
| `page` | Integer | `1` | Minimum `1` |
| `page_size` | Integer | `25` | Minimum `1`, maximum `100` |

**Filter composition.** Repeating the same filter combines values with OR (for example, `status=OPEN&status=IN_PROGRESS`). Combining different filters applies AND (for example, `status=OPEN&priority=URGENT`).

**Text search.** `search` runs a case-insensitive `LIKE` scan over `title` and `description` with wildcards escaped, combined with an exact `id` match when the term is numeric. A plain `LIKE` scan is fine at this size; SQLite FTS5 is the upgrade path if ticket volume outgrows it.

**List response shape.** Offset pagination returns `items`, `total` (count matching the active filters), `page` and `page_size`. Requesting a page past the end returns empty `items` with the matching `total`.

```json
{
  "items": [
    {
      "id": 1042,
      "title": "VPN drops every ten minutes",
      "category": "IT",
      "priority": "HIGH",
      "status": "OPEN",
      "reporter": { "id": 4, "name": "Employee Name" },
      "assignee": null,
      "version": 1,
      "created_at": "2026-12-18T14:20:00Z",
      "updated_at": "2026-12-18T14:20:00Z"
    }
  ],
  "total": 60,
  "page": 1,
  "page_size": 25
}
```

### Request bodies

**Create ticket (`POST /api/v1/tickets`)**

```json
{
  "title": "Projector in meeting room 3B won't turn on",
  "description": "Power light blinks amber after pressing the wall switch.",
  "category": "FACILITIES",
  "priority": "MEDIUM"
}
```

**Edit ticket (`PATCH /api/v1/tickets/{id}`)**

Only the ticket's reporter may edit it, and only while its status is `OPEN`. Include `version` and at least one editable field (`title`, `description`, `category` or `priority`). Each edit increments `version` and appends an `EDITED` event (`from_status` and `to_status` both `OPEN`).

```json
{
  "title": "Projector in meeting room 3B blinks amber",
  "priority": "HIGH",
  "version": 1
}
```

**Classify ticket (`PATCH /api/v1/tickets/{id}/classification`)**

Any support agent may reclassify a ticket while its status is not `CLOSED`. Include `version` and at least one of `category` or `priority`. Each reclassification increments `version` and appends a `RECLASSIFIED` event with `from_status` set to `null`, `to_status` equal to the ticket's current status, and `category` and `priority` set to the ticket's classification after the change.

```json
{
  "category": "IT",
  "priority": "HIGH",
  "version": 2
}
```

**Transition ticket (`POST /api/v1/tickets/{id}/transitions`)**

```json
{
  "to_status": "IN_PROGRESS",
  "version": 1
}
```

### Ticket detail (`GET /api/v1/tickets/{id}`)

Returns the ticket fields, `reporter` and `assignee` as `{ "id", "name" }` objects (or `null` for `assignee`), `version`, UTC timestamps and chronological `history` entries with each event's `actor`.

<details>
<summary>Example ticket detail response</summary>

```json
{
  "id": 1042,
  "title": "VPN drops every ten minutes",
  "description": "Disconnects repeatedly on office Wi-Fi since yesterday.",
  "category": "IT",
  "priority": "HIGH",
  "status": "IN_PROGRESS",
  "reporter": { "id": 4, "name": "Employee Name" },
  "assignee": { "id": 7, "name": "Support Agent" },
  "version": 2,
  "created_at": "2026-12-18T14:20:00Z",
  "updated_at": "2026-12-18T15:05:00Z",
  "history": [
    {
      "id": 2101,
      "type": "CREATED",
      "from_status": null,
      "to_status": "OPEN",
      "actor": { "id": 4, "name": "Employee Name" },
      "occurred_at": "2026-12-18T14:20:00Z"
    },
    {
      "id": 2114,
      "type": "STATUS_CHANGED",
      "from_status": "OPEN",
      "to_status": "IN_PROGRESS",
      "actor": { "id": 7, "name": "Support Agent" },
      "occurred_at": "2026-12-18T15:05:00Z"
    }
  ]
}
```

</details>

## ⚠️ Error responses (RFC 9457 Problem Details)

Every error response uses media type `application/problem+json` and a stable `type` URI so clients can handle failures programmatically.

| `type` | HTTP status | Meaning and extra fields |
|---|---|---|
| `/problems/bad-request` | `400` | Request body could not be read, such as invalid UTF-8 inside JSON. |
| `/problems/validation-error` | `422` | Request body, path or query parameter failed validation, including ids, pages and versions above 2,147,483,647; includes field errors. |
| `/problems/unauthenticated` | `401` | Missing, invalid or expired session cookie, or invalid login credentials. |
| `/problems/forbidden` | `403` | Caller lacks role or ownership permission, or `Origin` header check failed. |
| `/problems/not-found` | `404` | Ticket does not exist, or demo sign-in is disabled. |
| `/problems/email-taken` | `409` | An account with that email address already exists. |
| `/problems/invalid-transition` | `409` | Requested status move is not in the workflow transition table. |
| `/problems/ticket-not-editable` | `409` | Ticket can only be edited while `OPEN`, or cannot be reclassified once `CLOSED`. |
| `/problems/version-conflict` | `409` | Expected `version` is stale; includes the current ticket snapshot and who changed it. |
| `/problems/rate-limited` | `429` | Authentication rate limit exceeded. |
| `/problems/service-unavailable` | `503` | Database is unreachable. |

> [!IMPORTANT]
> **OpenAPI declaration for `422`.** FastAPI emits its own `HTTPValidationError` schema by default. We replace the validation exception handler and explicitly declare `422` as Problem Details in the OpenAPI document so Orval's generated frontend types and Schemathesis match the runtime response.

## 🔄 Live updates (`GET /api/v1/events`)

The SSE endpoint streams lightweight notifications after each ticket commit. Each connection receives only events its authenticated user is allowed to see.

- **Event names.** `ticket.created` when a ticket is opened; `ticket.updated` when a ticket is edited, reclassified or transitions status.
- **Payload.** JSON containing ids only (`{"ticket_id": 1042, "version": 2}`), never ticket content. The client invalidates matching TanStack Query caches and refetches through standard REST endpoints.
- **Keep-alive.** The server sends an SSE comment line (`: keep-alive`) every 15 seconds to keep proxies from closing idle streams.
- **Bounded queue and expiry.** Each connection's in-memory queue holds about 100 events. If a slow client overflows the queue or its session token expires, the server closes the stream; the client reconnects and refetches.

```text
: keep-alive

event: ticket.updated
data: {"ticket_id": 1042, "version": 2}
```

## 🔗 Related

- [DATA.md](DATA.md) — Underlying SQLite schema, priority ranks and indexes.
- [ARCHITECTURE.md](ARCHITECTURE.md) — Request flow diagram and OpenAPI-to-Orval workflow.
- [0004-concurrency-and-live-updates.md](adrs/0004-concurrency-and-live-updates.md) — Optimistic locking and SSE design.
- [0005-identifiers-and-pagination.md](adrs/0005-identifiers-and-pagination.md) — Integer ids and page-number pagination.
- [0006-authentication-and-abuse-protection.md](adrs/0006-authentication-and-abuse-protection.md) — JWT cookies, CORS, Origin checks and rate limits.
