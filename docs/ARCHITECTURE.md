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
- **Same site, different origins.** Both subdomains sit under `petri.zip`, so the API's `HttpOnly; Secure; SameSite=Strict` cookie travels with `credentials: "include"` requests and `EventSource` streams while strict CORS and an `Origin` check allow only the frontend origin.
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

- **Feature slices with a stateless core.** Both `api/` and `web/` are organized by feature with tool-enforced import rules (`router → service → repository → models`), while `core` stays shared and stateless for settings, database sessions, JWT decoding, error handlers and telemetry.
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

The SPA applies an optimistic update and sends a versioned transition request to FastAPI, which checks the session, role, `Origin` and workflow edge before updating SQLite and logging the event in one `BEGIN IMMEDIATE` transaction. After commit, the API broadcasts a lightweight SSE invalidation so other authorized clients refetch, or returns `409 Conflict` if another agent claimed the ticket first; the full sequence is walked through in [DETAILS.md](DETAILS.md#-a-ticket-claim-step-by-step).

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

- **Separate deploy lifecycles.** Hosting the frontend and API separately lets UI releases ship without restarting the API, while backward-compatible `/api/v1` changes always deploy to the API first.
- **API host still being chosen.** The São Paulo API host — AWS Lightsail, Fly.io or Northflank — is tracked in the [hosting decision](adrs/0009-hosting-and-delivery.md), and the container image in GHCR runs unchanged on all three.
- **Deep links on GitHub Pages.** Copying `index.html` to `404.html` lets GitHub Pages boot the React router for direct links such as `/tickets/42`; the [hosting decision](adrs/0009-hosting-and-delivery.md) shows how that request flows.

## 🔗 Related

- [REQUIREMENTS.md](REQUIREMENTS.md) — Functional scope, brief vocabulary and explicit assumptions.
- [DATA.md](DATA.md) — Full schema, indexes, SQLite settings, migrations and seed dataset.
- [API.md](API.md) — Endpoint contract, query parameters, Problem Details and SSE format.
- [TESTING.md](TESTING.md) — Test layers, conventions and coverage floors.
- [DETAILS.md](DETAILS.md) — Step-by-step ticket claim walkthrough and quality gates table.
- [ROADMAP.md](ROADMAP.md) — Delivery packages, dependencies and open decisions.
- [GLOSSARY.md](GLOSSARY.md) — Shared domain and technical terms.
- [adrs/README.md](adrs/README.md) — Complete register of architectural decisions.
