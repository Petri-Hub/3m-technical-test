# Architecture

The macro view: what runs where, how a request flows, and where each decision is recorded. Details live in the [ADRs](adr/), scope in [REQUIREMENTS.md](REQUIREMENTS.md), and order of work in [ROADMAP.md](ROADMAP.md).

## System

```text
 Employee or support agent (browser)
        │
        ├─ HTTPS ─►  GitHub Pages · 3m-test-website.petri.zip
        │            React SPA, static files on a CDN
        │
        └─ HTTPS ─►  API host · 3m-test-api.petri.zip          (host: ADR-0009)
                     one container
                     ├─ Uvicorn + FastAPI ("helpdesk")
                     │   ├─ REST   /api/v1/...      JSON in, JSON or Problem Details out
                     │   └─ SSE    /api/v1/events   ids of changed tickets
                     ├─ SQLite file on a persistent volume, WAL mode   (ADR-0002)
                     └─ OpenTelemetry → OTLP collector, when one is configured
```

The two subdomains are different origins on the same site, so the API's httpOnly cookie reaches the API from the SPA, CORS allows only the SPA's origin, and JavaScript never sees the token ([ADR-0006](adr/0006-authentication-and-abuse-protection.md)).

## How a change flows

1. The agent clicks "Start work" on an open ticket. The UI shows it as In progress at once (optimistic update) and sends the transition with the version it saw.
2. The API authenticates the cookie, checks the role, and validates the body against the request model.
3. The ticket service checks the transition against the workflow table ([ADR-0003](adr/0003-ticket-workflow-and-history.md)). Then, in one transaction, it updates the ticket only if the version still matches ([ADR-0004](adr/0004-concurrency-and-live-updates.md)), assigns the agent and appends the history event.
4. After the commit, the service publishes `{type, ticket_id, version}` to the in-memory broker.
5. Every open SSE connection allowed to see that ticket receives the event. Each client invalidates its cached queries and refetches through the normal endpoints.
6. If another agent got there first, step 3 matches no row. The API answers 409 naming who took the ticket, and the UI rolls back and says so.

## Data

| Table | Columns | Notes |
|---|---|---|
| `users` | `id`, `email`, `name`, `password_hash`, `role`, `created_at` | Email stored lowercase and unique. Role is `EMPLOYEE` or `SUPPORT` |
| `tickets` | `id`, `number`, `title`, `description`, `category`, `priority`, `status`, `reporter_id`, `assignee_id`, `version`, `created_at`, `updated_at` | Current state, the source of truth. Priority stored as its rank |
| `ticket_events` | `id`, `ticket_id`, `type`, `from_status`, `to_status`, `actor_id`, `occurred_at` | Append-only history and audit trail |

Ids are UUIDv7. `number` is the human ticket number. All times are UTC and shown in the viewer's local time ([ADR-0005](adr/0005-identifiers-and-pagination.md)).

## API surface

This is a draft. M3 makes it final in `docs/API.md`, and the OpenAPI document becomes the source of truth.

| Method and path | Who | Purpose |
|---|---|---|
| `POST /api/v1/auth/register` | Anyone | Create an employee account and sign in |
| `POST /api/v1/auth/login` · `POST /api/v1/auth/logout` | Anyone | Set or clear the session cookie |
| `GET /api/v1/auth/me` | Signed in | Current user |
| `POST /api/v1/auth/demo-sign-in` | Anyone, demo mode only | Sign in as a seeded demo employee or agent |
| `GET /api/v1/tickets` | Signed in | List with filters, sort and cursor. Employees see only their own tickets |
| `POST /api/v1/tickets` | Employee or agent | Create a ticket |
| `GET /api/v1/tickets/{id}` | Reporter or agent | Detail with history |
| `POST /api/v1/tickets/{id}/transitions` | Agent | Change status, sending the expected version |
| `GET /api/v1/events` | Signed in | SSE stream of ticket changes |
| `GET /health` | Anyone | Liveness and database check |

## Repository

```text
api/        FastAPI app, tests, migrations, openapi.json
web/        React SPA, tests, generated client in src/api/
e2e/        Playwright smoke tests (bonus track)
load/       k6 scripts (bonus track)
infra/      deploy config for the chosen host
docs/       requirements, ADRs, roadmap, design, and these docs
AGENTS.md   how agents work in this repository
```

Code inside `api/` and `web/` is sliced by feature, with boundaries enforced by tools ([ADR-0007](adr/0007-feature-sliced-architecture.md)). The frontend client is generated from the API's OpenAPI document ([ADR-0008](adr/0008-frontend-stack-and-api-contract.md)).

## Quality gates

| Gate | API | Web |
|---|---|---|
| Format | ruff format | Prettier |
| Lint | ruff | ESLint (typescript-eslint strict, React hooks) |
| Types | mypy, strict | tsc, strict |
| Boundaries | import-linter | eslint-plugin-boundaries |
| Tests | pytest: unit and HTTP integration against a real SQLite file | Vitest, Testing Library, MSW |
| Contract | exported `openapi.json` matches the code | generated client matches `openapi.json` |
| End to end | Playwright against Docker Compose (bonus track) | |

`make check` runs every gate locally, and CI runs the same command on every pull request.

## Where it started

The first sketch, drawn on a whiteboard before any code.

![The first architecture sketch: React 19 and TypeScript on the left, an undecided Python backend in the middle, SQLite on the right, Orval bridging them, and the deploy and AI tooling notes around them](images/whiteboard.jpg)

Three things changed after discussion. The backend box marked `???` became FastAPI ([ADR-0001](adr/0001-backend-framework.md)). Render became an open choice between hosts with a São Paulo region, and git flow became GitHub flow ([ADR-0009](adr/0009-hosting-and-delivery.md)).
