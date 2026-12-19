<h1 align="center">🎫 Helpdesk</h1>

<br>

<h3 align="center">An internal support-ticket portal built with React, FastAPI and SQLite.<br>Documented and checked so people and coding agents can safely continue it</h3>

<p align="center">
  <img alt="Python 3.14" src="https://img.shields.io/badge/Python-3.14-3776AB?logo=python&logoColor=white" /> <img alt="React 19" src="https://img.shields.io/badge/React-19-20232A?logo=react&logoColor=61DAFB" /> <a href="LICENSE"><img alt="License" src="https://img.shields.io/github/license/Petri-Hub/3m-technical-test" /></a> <a href="https://github.com/Petri-Hub/3m-technical-test/commits/main"><img alt="Last commit" src="https://img.shields.io/github/last-commit/Petri-Hub/3m-technical-test" /></a>
</p>

<br>

## About

> **TL;DR:** employees open support tickets, and support agents claim, work and resolve them through a fixed workflow with a full audit trail. One FastAPI process owns a SQLite file and pushes the id of each change over a live stream to a React app served from GitHub Pages, which refetches what changed.

> [!NOTE]
> **Work in progress.** Requirements, decisions, design and docs are in place, and the API host is picked at deploy time. The code lands package by package, following the [roadmap](docs/ROADMAP.md), and this page is updated as it does.

## How it works

```mermaid
flowchart LR
  people["Employees and<br/>support agents"]
  web["Web app<br/>React 19 on GitHub Pages"]
  api["API<br/>FastAPI, one process"]
  db[("SQLite<br/>one file, WAL mode")]

  people -- "HTTPS" --> web
  web -- "REST, session cookie" --> api
  api -. "ids of changed tickets, SSE" .-> web
  api -- "reads and writes" --> db
```

**Two agents can claim the same ticket in the same second, and exactly one wins.** Each sends the ticket version it saw, the database applies only the first update, and the second agent gets a `409` naming who took the ticket, so their screen rolls back. Every other open screen receives the change over the live stream and refetches. [ARCHITECTURE.md](docs/ARCHITECTURE.md) shows the system in C4 views.

The REST API, under `/api/v1`, with every error as RFC 9457 Problem Details ([API.md](docs/API.md)):

```text
POST /auth/register · /auth/login · /auth/logout · /auth/demo-sign-in    GET /auth/me
GET  /tickets?status=&category=&priority=&sort=&order=&cursor=           POST /tickets
GET  /tickets/{id}           ticket and its full history
POST /tickets/{id}/transitions   { "to_status": "IN_PROGRESS", "version": 3 }
GET  /events                 live stream of ticket changes
```

## Getting started

Running it needs only Docker:

```bash
make dev    # the full stack in Docker Compose, with seed data and demo sign-in
```

Open `http://localhost:5173` and pick **Continue as employee** or **Continue as support agent** to try both sides of the workflow. The API answers on `http://localhost:8000`, with interactive docs at `/docs`.

Working on it also needs [uv](https://docs.astral.sh/uv/) and [pnpm](https://pnpm.io/):

```bash
make check  # format, lint, types, import boundaries, contract drift, unit and integration tests
make e2e    # browser tests against the running stack
```

## Trade-offs

Each row links to its decision record, with the alternatives and what would change our mind.

| We chose | Over | Because | What it costs |
|---|---|---|---|
| [**SQLite on one instance**](docs/adrs/0002-sqlite-single-instance.md) | Postgres | A small company's tickets fit one file, there is no server to run, and tests use the real engine | One writer at a time and one host; backups need `VACUUM INTO`, since copying a live file can corrupt it |
| [**FastAPI**](docs/adrs/0001-backend-framework.md) | Django, Flask | Typed models give validation and the OpenAPI contract from one source, and async holds open streams cheaply | No built-in auth, admin or structure, and async SQLAlchemy needs every load spelled out |
| [**Optimistic locking**](docs/adrs/0004-concurrency-and-live-updates.md) | Locking a ticket while someone views it | No locks to expire or clean up after closed tabs | The UI must roll back and explain every conflict |
| [**Live updates over SSE, ids only**](docs/adrs/0004-concurrency-and-live-updates.md) | WebSockets, polling | Updates flow one way, and clients refetch through the normal API, so authorization lives in one place | Each change triggers a refetch in every open tab, and the in-memory broker ties us to one process |
| [**Append-only history**](docs/adrs/0003-ticket-workflow-and-history.md) | Event sourcing | A full audit trail and time in each status, without replaying events | Current state and history are separate writes that must share one transaction |
| [**Integer ids and cursor pages**](docs/adrs/0005-identifiers-and-pagination.md) | UUIDs, offset pages | `#1042` is what people say out loud, and pages stay stable while tickets arrive | Signed-in users can estimate the ticket count, and there's no "jump to page 7" |
| [**A stateless token in an httpOnly cookie**](docs/adrs/0006-authentication-and-abuse-protection.md) | Server sessions | No session store, and page scripts can't read the token | No revocation, and role changes wait up to 8 hours; web and API must share a parent domain |
| [**A client generated from the API contract**](docs/adrs/0008-frontend-stack-and-api-contract.md) | A hand-written client | Types, form validation and test mocks can't drift from the API | Generated code in every contract diff, and the live stream's client stays hand-written |
| [**Separate hosting for web and API**](docs/adrs/0009-hosting-and-delivery.md) | One container serving both | A UI release never restarts the API | CORS and Origin checks, a CSP limited to a meta tag, and deep links that load through a `404.html` copy |
| [**Feature slices**](docs/adrs/0007-feature-sliced-architecture.md) | Clean or hexagonal architecture | Nothing sits behind an interface waiting to be swapped | Some thin files in small features |

Kubernetes, Redis, Elasticsearch and other things we left out on purpose, with what would bring each back, are in the [what we left out](docs/adrs/0010-what-we-left-out.md) record.

## Assumptions

The brief leaves some product questions open. [REQUIREMENTS.md](docs/REQUIREMENTS.md) lists all of them with our answers.

- **There are accounts, though the brief doesn't ask for them,** because the two roles have different powers and the history must say who did what. A demo mode signs in with one click.
- **Employees see only their own tickets.** Support agents see all tickets, and only they change status. Sign-up creates employees; support accounts come from the seed data.
- **The workflow moves forward, and a resolved ticket can reopen.** Claiming a ticket assigns it to the agent, and a closed ticket is final.
- **Priority sorts by urgency, Urgent first,** not alphabetically. Categories are IT, Facilities, HR and Other.
- **The workload is small:** tens to a few hundred people and at most a few hundred tickets a week.

## Built to be continued

| &nbsp;&nbsp;&nbsp;&nbsp;&nbsp; | What | How |
|:---:|---|---|
| 🤖 | **Rules agents load first** | [AGENTS.md](AGENTS.md) sets the code style, layering, contract workflow and definition of done, and a [writing guide](docs/WRITING.md) keeps every doc in the same shape |
| 🧱 | **Boundaries a tool checks** | import-linter and eslint-plugin-boundaries fail the build when one layer reaches into another |
| 🔒 | **Security on by default** | Argon2id hashing, an Origin check on every write, rate limits on sign-in, and no demo password anywhere in the repository |
| 🧪 | **Tests at every layer** | Unit, integration against a real SQLite file, component and in-browser tests; k6 load tests and schema fuzzing on the bonus track |
| 🌱 | **A lived-in demo** | About 60 seeded tickets over three weeks, so the first screen already looks like a working queue |

## Documentation

| Doc | Read it for |
|---|---|
| [REQUIREMENTS.md](docs/REQUIREMENTS.md) | What the brief asks for, and every assumption we made |
| [ARCHITECTURE.md](docs/ARCHITECTURE.md) | The system in C4 views, and how one change travels through it |
| [API.md](docs/API.md) | Endpoints, errors and the live stream |
| [DATA.md](docs/DATA.md) | Tables, indexes, SQLite settings and the seed data |
| [DESIGN.md](docs/DESIGN.md) | The visual direction and design tokens |
| [TESTING.md](docs/TESTING.md) | Which test catches which risk |
| [ROADMAP.md](docs/ROADMAP.md) | The work packages, the schedule and what comes later |
| [GLOSSARY.md](docs/GLOSSARY.md) | The domain words, in English and in the brief's Portuguese |
| [DETAILS.md](docs/DETAILS.md) | Extended material kept out of the docs above |
| [adrs/README.md](docs/adrs/README.md) | Every decision record |

## Technologies

| &nbsp;&nbsp;&nbsp;&nbsp;&nbsp; | Technology | Used for |
|:---:|---|---|
| <img src="https://cdn.simpleicons.org/react" width="20" height="20" alt="" /> | React 19 and TypeScript | The web app, compiled with the React Compiler |
| <img src="https://cdn.simpleicons.org/tailwindcss" width="20" height="20" alt="" /> | Tailwind CSS and shadcn/ui | Styling and accessible components, themed from the design tokens |
| <img src="https://cdn.simpleicons.org/reactquery" width="20" height="20" alt="" /> | TanStack Query and Router | Server state, optimistic updates, and filters kept in the URL |
| <img src="https://cdn.simpleicons.org/openapiinitiative" width="20" height="20" alt="" /> | Orval | The client, types, form schemas and test mocks, generated from the API contract |
| <img src="https://cdn.simpleicons.org/fastapi" width="20" height="20" alt="" /> | FastAPI and Pydantic | The API, its validation and its OpenAPI document |
| <img src="https://cdn.simpleicons.org/sqlalchemy" width="20" height="20" alt="" /> | SQLAlchemy and Alembic | Typed queries and migrations |
| <img src="https://cdn.simpleicons.org/sqlite/0F80CC" width="20" height="20" alt="" /> | SQLite | The database |
| <img src="https://cdn.simpleicons.org/pytest" width="20" height="20" alt="" /> | pytest and Vitest | API and web tests |
| <img src="https://playwright.dev/img/playwright-logo.svg" width="20" height="20" alt="" /> | Playwright | Browser tests against the full stack |
| <img src="https://cdn.simpleicons.org/k6" width="20" height="20" alt="" /> | k6 | Load tests on the ticket list (bonus track) |
| <img src="https://cdn.simpleicons.org/opentelemetry/F5A800" width="20" height="20" alt="" /> | OpenTelemetry | Traces for requests and queries, and logs that carry the trace id |
| <img src="https://cdn.simpleicons.org/docker" width="20" height="20" alt="" /> | Docker | The API image and the local stack |
| <img src="https://cdn.simpleicons.org/githubactions" width="20" height="20" alt="" /> | GitHub Actions | The checks on every pull request, and both deploys |

## What's inside

The layout the code is landing in:

```text
.
├── api/             # FastAPI app: core, auth and tickets features, migrations, tests
├── web/             # React app: app shell, features, shared UI, generated client
├── e2e/             # Playwright tests against the full stack
├── load/            # k6 load tests (bonus track)
├── infra/           # deploy config for the API host
├── docs/            # requirements, architecture, decisions, design and specs
└── AGENTS.md        # the rules every coding agent follows here
```

## With more time

- **Revocable sessions,** with short-lived access tokens and refresh tokens.
- **Reassigning tickets** between agents. Today the agent who claims a ticket keeps it.
- **Resolution confirmation,** so the employee accepts a fix before the ticket closes.
- **Comments and attachments** on tickets.
- **Business-hour SLAs** and notifications on status changes.
- **Full-text search** with SQLite's built-in FTS5, before any search engine.
- **Off-site backups,** and then Postgres with a second API instance, following the exit path in the [SQLite decision](docs/adrs/0002-sqlite-single-instance.md).

## Where it started

<p align="center">
  <img src="docs/images/whiteboard.jpg" width="100%" alt="The first architecture sketch on a whiteboard: React 19 and TypeScript on the left, an undecided Python backend in the middle, SQLite on the right, and Orval bridging them" />
</p>

The first sketch, drawn before any code. The backend box marked `???` became FastAPI. Three ideas got simpler on the way: Render became split hosting, Gitflow became short-lived branches into `main`, and UUIDv7 became plain integer ids.

## License

This repository is licensed under the [MIT License](LICENSE).
