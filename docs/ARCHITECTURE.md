# Architecture

## 🎯 In short

> Helpdesk is an internal portal where employees open support tickets and the support team works them through a fixed workflow. A React app served as static files from GitHub Pages talks to one FastAPI service, which keeps everything in a single SQLite file. The views below follow the C4 model, zooming in from who uses the system to what runs inside the API.

## 🧭 System context

```mermaid
flowchart LR
  employee["<b>Employee</b><br/><i>[Person]</i><br/>Opens tickets and follows them"]
  agent["<b>Support agent</b><br/><i>[Person]</i><br/>Claims, works and resolves tickets"]
  helpdesk["<b>Helpdesk</b><br/><i>[Software system]</i><br/>Internal portal where support requests are opened, tracked and resolved"]
  otel["<b>Telemetry backend</b><br/><i>[External system]</i><br/>Any OpenTelemetry collector, optional"]

  employee -- "Opens and follows tickets" --> helpdesk
  agent -- "Claims, works and resolves tickets" --> helpdesk
  helpdesk -. "Sends traces and metrics · OTLP" .-> otel

  classDef person fill:#08427b,stroke:#052e56,color:#fff
  classDef system fill:#1168bd,stroke:#0b4884,color:#fff
  classDef external fill:#8a8a8a,stroke:#6b6b6b,color:#fff
  class employee,agent person
  class helpdesk system
  class otel external
```

- **Two user roles.** Employees submit tickets and follow their own requests; support agents see every ticket and move it through the workflow.
- **Optional observability.** OpenTelemetry traces and metrics export over OTLP whenever a collector is configured, without adding a required runtime dependency.

## 🧱 Containers

```mermaid
flowchart LR
  employee["<b>Employee</b><br/><i>[Person]</i><br/>Opens tickets and follows them"]
  agent["<b>Support agent</b><br/><i>[Person]</i><br/>Claims, works and resolves tickets"]

  subgraph helpdesk["Helpdesk · software system"]
    web["<b>Web app</b><br/><i>[Container: React 19, TypeScript, Vite]</i><br/>Ticket list, detail, forms and sign-in"]
    api["<b>API</b><br/><i>[Container: Python 3.14, FastAPI]</i><br/>REST under /api/v1 and a live stream of changes"]
    db[("<b>Database</b><br/><i>[Container: SQLite, WAL mode]</i><br/>Users, tickets and their history")]
  end

  otel["<b>Telemetry backend</b><br/><i>[External system]</i><br/>Any OpenTelemetry collector, optional"]

  employee -- "Uses · HTTPS" --> web
  agent -- "Uses · HTTPS" --> web
  web -- "Calls and listens · JSON, SSE, cookie" --> api
  api -- "Reads and writes · SQLAlchemy" --> db
  api -. "Sends telemetry · OTLP" .-> otel

  classDef person fill:#08427b,stroke:#052e56,color:#fff
  classDef container fill:#1168bd,stroke:#0b4884,color:#fff
  classDef external fill:#8a8a8a,stroke:#6b6b6b,color:#fff
  class employee,agent person
  class web,api,db container
  class otel external
  style helpdesk fill:none,stroke:#1168bd,stroke-dasharray:6 4
```

- **One instance on purpose.** SQLite, the in-memory SSE broker and the in-memory rate limiter all assume one API process, keeping operations simple while preserving a clean exit path to Postgres.
- **Same site, different origins.** Both subdomains sit under `petri.zip`, so the API's `HttpOnly; Secure; SameSite=Strict` cookie travels with `credentials: "include"` requests and `EventSource` streams while remaining unreadable to JavaScript. Strict CORS and an `Origin` check on every mutation allow only the frontend origin.
- **Generated contract across the boundary.** The React app calls `/api/v1` through a client generated from FastAPI's OpenAPI schema and listens on `/api/v1/events` for live invalidations.

## 🧩 Inside the API

```mermaid
flowchart TB
  web["<b>Web app</b><br/><i>[Container: React]</i>"]

  subgraph api["API · container"]
    direction TB
    auth["<b>Auth</b><br/><i>[Feature slice]</i><br/>Accounts, passwords, session cookie, demo sign-in"]
    tickets["<b>Tickets</b><br/><i>[Feature slice]</i><br/>Tickets, workflow, history, list queries"]
    live["<b>Live updates</b><br/><i>[SSE endpoint and broker]</i><br/>Sends each change to the connections allowed to see it"]
    core["<b>Core</b><br/><i>[Shared module, used by every slice]</i><br/>Settings, database sessions, current user, errors, telemetry"]
  end

  db[("<b>Database</b><br/><i>[Container: SQLite]</i>")]

  web -- "Signs in and out" --> auth
  web -- "Lists, opens and changes tickets" --> tickets
  web -- "Listens for changes · SSE" --> live
  tickets -- "Publishes each committed change" --> live
  auth -- "Users" --> db
  tickets -- "Tickets and events" --> db

  classDef container fill:#1168bd,stroke:#0b4884,color:#fff
  classDef component fill:#85bbf0,stroke:#5d82a8,color:#000
  class web,db container
  class auth,tickets,live,core component
  style api fill:none,stroke:#1168bd,stroke-dasharray:6 4
```

- **Feature slices with tool-enforced import rules.** Both `api/` and `web/` are organized by feature rather than technical layer; `import-linter` enforces one-way dependencies (`router → service → repository → models`) and stops `core` from importing any feature.
- **Stateless shared core.** `core` holds settings, database sessions, JWT decoding into a `Principal` without a database lookup, Problem Details error handlers and telemetry.
- **Post-commit live updates.** Only after SQLite commits does the tickets slice publish the ticket id and version to the SSE broker, which fans each event out to authorized connections.

## 🔄 How a change flows

```mermaid
sequenceDiagram
    participant UI as Agent Browser (SPA)
    participant API as FastAPI Service
    participant DB as SQLite (WAL)
    participant SSE as In-Memory Broker
    participant Peer as Other Connected Clients

    UI->>UI: Optimistic update (IN_PROGRESS)
    UI->>API: POST /api/v1/tickets/1042/transitions (version=1)
    API->>API: Verify JWT cookie, SUPPORT role, Origin, workflow edge
    API->>DB: BEGIN IMMEDIATE + UPDATE WHERE id=1042 AND version=1
    alt Version matches
        DB-->>API: 1 row updated (version=2) + INSERT ticket_events + COMMIT
        API->>SSE: Publish ticket.updated {ticket_id: 1042, version: 2}
        API-->>UI: 200 OK (updated ticket)
        SSE-->>Peer: SSE event: ticket.updated
        Peer->>API: Invalidate cache & refetch via GET
    else Another agent claimed first
        DB-->>API: 0 rows updated + ROLLBACK
        API-->>UI: 409 Conflict (current ticket + who claimed it)
        UI->>UI: Roll back optimistic state & display conflict notice
    end
```

<details>
<summary>Step-by-step walkthrough</summary>

1. **Optimistic UI.** The agent clicks "Start work" on open ticket `#1042`. TanStack Query displays `IN_PROGRESS` immediately and sends `POST /api/v1/tickets/1042/transitions` with `{ "to_status": "IN_PROGRESS", "version": 1 }`.
2. **Auth and validation.** FastAPI checks the `Origin` header, decodes the httpOnly JWT cookie into a `Principal` without hitting the database, enforces the `SUPPORT` role and validates the body with `extra="forbid"`.
3. **Atomic write.** Inside a `BEGIN IMMEDIATE` transaction, the ticket service validates `OPEN → IN_PROGRESS` against the workflow table, runs a conditional `UPDATE ... WHERE id = 1042 AND version = 1` that assigns the agent and bumps `version` to `2`, and appends one `STATUS_CHANGED` row to `ticket_events`.
4. **Post-commit broadcast.** After SQLite commits, the service publishes `{ "ticket_id": 1042, "version": 2 }` to the in-memory SSE broker.
5. **Scoped refetch.** Every open `/api/v1/events` stream permitted to view ticket `#1042` receives the notification, invalidates its TanStack Query cache and refetches through the regular REST endpoints so authorization stays in one place.
6. **Conflict rollback.** If another agent committed first, step 3 updates zero rows. The API returns `409 Conflict` (`/problems/version-conflict`) with the current ticket and who changed it, and the SPA rolls back the optimistic UI and tells the agent.

</details>

## 🚀 Deployment

```mermaid
flowchart LR
  subgraph browser["Browser · employee or agent"]
    spa["<b>Web app</b><br/><i>[React SPA running in the page]</i>"]
  end

  subgraph github["GitHub"]
    actions["<b>GitHub Actions</b><br/><i>[CI and delivery]</i>"]
    pages["<b>GitHub Pages</b><br/><i>[Static hosting and CDN]</i><br/>helpdesk-web.petri.zip"]
    ghcr["<b>Container registry</b><br/><i>[GHCR]</i><br/>API image tagged by commit"]
  end

  subgraph host["API host · São Paulo region"]
    api["<b>API container</b><br/><i>[Docker: FastAPI and Uvicorn]</i><br/>helpdesk-api.petri.zip"]
    vol[("<b>Persistent volume</b><br/><i>[SQLite file and backups]</i>")]
  end

  actions -- "Publishes the build" --> pages
  actions -- "Pushes the image" --> ghcr
  ghcr -- "Pulled on deploy" --> api
  pages -- "Serves HTML, JS, CSS" --> spa
  spa -- "REST and SSE · HTTPS, cookie" --> api
  api -- "Reads and writes" --> vol

  classDef container fill:#1168bd,stroke:#0b4884,color:#fff
  classDef external fill:#8a8a8a,stroke:#6b6b6b,color:#fff
  class spa,api,vol container
  class actions,pages,ghcr external
  style browser fill:none,stroke:#6b6b6b
  style github fill:none,stroke:#6b6b6b
  style host fill:none,stroke:#6b6b6b
```

- **Separate deploy lifecycles.** We host the frontend and API separately so UI releases never restart or redeploy the API. API changes stay backward compatible within `/api/v1`, and the API always deploys before the frontend.
- **API host still being chosen.** The São Paulo API host — AWS Lightsail, Fly.io or Northflank — is tracked in the [hosting decision](adrs/0009-hosting-and-delivery.md), and the container image in GHCR runs unchanged on all three.
- **Deep links on GitHub Pages.** Copying `index.html` to `404.html` lets GitHub Pages boot the React router for direct links such as `/tickets/42`; the [hosting decision](adrs/0009-hosting-and-delivery.md) shows how that request flows.

## 🧰 Stack

| Technology | Role in Helpdesk |
|---|---|
| ![React 19](https://img.shields.io/badge/React_19-20232A?logo=react&logoColor=61DAFB) | Component UI for employee and support portals, compiled with React Compiler 1.0. |
| ![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white) | Strict static typing across all frontend code; no plain JavaScript source files. |
| ![Vite](https://img.shields.io/badge/Vite-646CFF?logo=vite&logoColor=white) | Frontend dev server and route-split static bundle builder for GitHub Pages. |
| ![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?logo=tailwindcss&logoColor=white) | Utility-first styling (v4) backed by CSS custom properties for light and dark themes. |
| ![shadcn/ui](https://img.shields.io/badge/shadcn%2Fui-000000?logo=shadcnui&logoColor=white) | Owned accessible UI primitives copied into `web/src/shared/ui/`. |
| ![TanStack Query](https://img.shields.io/badge/TanStack_Query-FF4154?logo=reactquery&logoColor=white) | Server-state cache, optimistic updates and SSE-driven invalidation, paired with TanStack Router for typed URL filters. |
| ![Orval](https://img.shields.io/badge/Orval-6BA539?logo=openapiinitiative&logoColor=white) | Generates TypeScript types, TanStack Query hooks, Zod form schemas and MSW mocks from `api/openapi.json`. |
| ![Python 3.14](https://img.shields.io/badge/Python_3.14-3776AB?logo=python&logoColor=white) | Runtime for the API. |
| ![FastAPI](https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white) | Async HTTP API, Pydantic v2 validation, OpenAPI 3.1 generation and built-in SSE responses. |
| ![SQLAlchemy](https://img.shields.io/badge/SQLAlchemy-D71F00?logo=sqlalchemy&logoColor=white) | Typed async ORM over `aiosqlite` with `lazy="raise"` to prevent hidden queries. |
| ![Alembic](https://img.shields.io/badge/Alembic-6BA539?logo=sqlalchemy&logoColor=white) | Schema migrations running in batch mode after a `VACUUM INTO` safety backup on startup. |
| ![SQLite](https://img.shields.io/badge/SQLite-003B57?logo=sqlite&logoColor=white) | Single-file persistent database in WAL mode with `BEGIN IMMEDIATE` write transactions. |
| ![pytest](https://img.shields.io/badge/pytest-0A9EDC?logo=pytest&logoColor=white) | Unit and real-SQLite HTTP integration tests for the API. |
| ![Vitest](https://img.shields.io/badge/Vitest-6E9F18?logo=vitest&logoColor=white) | Fast frontend unit and component tests paired with Testing Library and generated MSW handlers. |
| ![Playwright](https://img.shields.io/badge/Playwright-2EAD33?logo=playwright&logoColor=white) | End-to-end browser tests driving the real SPA against the real API in Docker Compose. |
| ![Docker](https://img.shields.io/badge/Docker-2496ED?logo=docker&logoColor=white) | Reproducible API container image published to GHCR and local full-stack runtime via Compose. |
| ![GitHub Actions](https://img.shields.io/badge/GitHub_Actions-2088FF?logo=githubactions&logoColor=white) | Runs `make check`, contract drift checks, Playwright E2E, GHCR image builds and GitHub Pages deploys. |

## 🗄️ Data

```mermaid
erDiagram
    USERS {
        int id PK
        text email UK
        text role
    }
    TICKETS {
        int id PK
        int priority
        text status
        int reporter_id FK
        int assignee_id FK
        int version
    }
    TICKET_EVENTS {
        int id PK
        int ticket_id FK
        text type
        int actor_id FK
    }
    USERS ||--o{ TICKETS : reports
    USERS ||--o{ TICKETS : assigned
    TICKETS ||--|{ TICKET_EVENTS : history
    USERS ||--o{ TICKET_EVENTS : actor
```

Every table uses sequential integer primary keys — a ticket's `id` is the `#1042` number users read and share. `tickets` holds the current state with an integer `version` lock and numeric priority rank, while `ticket_events` is an append-only audit log written in the same transaction. Full column definitions, indexes, SQLite pragmas and the seed dataset live in [DATA.md](DATA.md).

## 🌐 API at a glance

- **Versioned REST surface.** Auth (`register`, `login`, `logout`, `me`, `demo-sign-in`) and tickets (`list`, `create`, `detail`, `transitions`) live under `/api/v1`, alongside `GET /api/v1/events` (SSE) and `GET /health`.
- **Stateless cookie sessions.** `HS256` JWTs expire after eight hours and travel in an `HttpOnly; SameSite=Strict` cookie backed by strict CORS and `Origin` checks on mutations.
- **Stable list pagination.** `GET /api/v1/tickets` supports repeatable `status`, `category` and `priority` filters, `created` or `priority` sorting, and forward-only opaque base64url cursors.
- **Uniform errors.** Every failure returns RFC 9457 Problem Details (`application/problem+json`), including `422` validation errors declared explicitly in OpenAPI.
- **Generated contract.** FastAPI exports `api/openapi.json` and Orval generates the frontend client, hooks, Zod schemas and MSW handlers; CI fails on drift.

Full endpoint tables, payloads, error types and SSE framing live in [API.md](API.md).

## 📁 Repository map

```text
api/        FastAPI app (core + features/auth + features/tickets), Alembic migrations, tests, openapi.json
web/        React 19 SPA (app + features + shared + generated api/), Vitest tests
e2e/        Playwright end-to-end tests against Docker Compose (main track)
load/       k6 load tests in TypeScript (bonus track)
infra/      Deployment config (and Terraform if AWS Lightsail is chosen)
docs/       Requirements, architecture, API, data, testing, roadmap, glossary, writing guide, ADRs
AGENTS.md   Operating instructions for coding agents in this repository
```

Both `api/` and `web/` are organized by feature rather than technical layer, with import rules enforced automatically by `import-linter` and `eslint-plugin-boundaries`.

## 🧪 Quality gates

| Gate | API (`api/`) | Web (`web/`) |
|---|---|---|
| **Format** | `ruff format` | Prettier |
| **Lint** | `ruff` | ESLint (`typescript-eslint` strict, React hooks) |
| **Types** | `mypy --strict` | `tsc --noEmit` (strict) |
| **Boundaries** | `import-linter` | `eslint-plugin-boundaries` |
| **Tests** | `pytest` (unit + real SQLite integration) | Vitest, Testing Library, generated MSW |
| **Contract** | Exported `api/openapi.json` matches app code | Orval output matches `api/openapi.json` |
| **End to end** | Playwright against full Docker Compose stack (🔵 Main) | |

`make check` runs every gate except Playwright locally, and GitHub Actions runs the full suite on every pull request.

## 🖼️ Where it started

The initial whiteboard sketch, drawn before writing code.

![The first architecture sketch: React 19 and TypeScript on the left, an undecided Python backend in the middle, SQLite on the right, Orval bridging them, and the deploy and AI tooling notes around them](images/whiteboard.jpg)

Four decisions evolved from that sketch during planning and review:

- **Backend framework.** The box marked `???` became FastAPI on Python 3.14; see the [backend framework decision](adrs/0001-backend-framework.md).
- **Hosting topology.** Render was replaced by GitHub Pages for the static SPA plus a dedicated São Paulo API host still being finalized; see the [hosting decision](adrs/0009-hosting-and-delivery.md).
- **Branching model.** Git flow was simplified to GitHub flow with short-lived branches merging into `main`, also recorded in the [hosting decision](adrs/0009-hosting-and-delivery.md).
- **Identifiers.** UUIDv7 plus a separate sequential ticket number was simplified to sequential integer primary keys; see the [ids and pagination decision](adrs/0005-identifiers-and-pagination.md).

## 🔗 Related

- [REQUIREMENTS.md](REQUIREMENTS.md) — Functional scope, brief vocabulary and explicit assumptions.
- [DATA.md](DATA.md) — Full schema, indexes, SQLite settings, migrations and seed dataset.
- [API.md](API.md) — Endpoint contract, query parameters, Problem Details and SSE format.
- [TESTING.md](TESTING.md) — Test layers, conventions and coverage floors.
- [ROADMAP.md](ROADMAP.md) — Delivery packages, dependencies and open decisions.
- [GLOSSARY.md](GLOSSARY.md) — Shared domain and technical terms.
- [adrs/README.md](adrs/README.md) — Complete register of architectural decisions.
