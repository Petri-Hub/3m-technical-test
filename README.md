<h1 align="center">🎫 Helpdesk</h1>

<br>

<h3 align="center">An internal support-ticket portal.<br>A small system with serious tooling, built to be read and continued by people and agents</h3>

<p align="center">
  <img alt="Python 3.14" src="https://img.shields.io/badge/Python-3.14-3776AB?logo=python&logoColor=white" /> <img alt="React 19" src="https://img.shields.io/badge/React-19-20232A?logo=react&logoColor=61DAFB" /> <a href="LICENSE"><img alt="License" src="https://img.shields.io/github/license/Petri-Hub/3m-technical-test" /></a> <a href="https://github.com/Petri-Hub/3m-technical-test/commits/main"><img alt="Last commit" src="https://img.shields.io/github/last-commit/Petri-Hub/3m-technical-test" /></a>
</p>

<br>

## About

> **TL;DR:** employees open support tickets, and the support team claims, works and resolves them through a fixed workflow, with every status change on record. A React app on GitHub Pages talks to one FastAPI service that keeps everything in a single SQLite file and pushes each change to every open screen. The system stays deliberately small. The effort went into the decisions, the checks and the documentation around it.

> [!NOTE]
> **Work in progress.** The requirements, decisions, design and docs are done. The code lands package by package, following the [roadmap](docs/ROADMAP.md), and this page is updated as it does.

## How it works

```mermaid
flowchart LR
  people["Employees and<br/>support agents"]
  web["Web app<br/>React 19 on GitHub Pages"]
  api["API<br/>FastAPI, one process"]
  db[("SQLite<br/>one file, WAL mode")]

  people -- "HTTPS" --> web
  web -- "REST, session cookie" --> api
  api -. "live changes, SSE" .-> web
  api -- "reads and writes" --> db
```

**The interesting moment is two agents claiming the same ticket in the same second.** Each sends the ticket version it saw. The database applies exactly one of the updates, and the other agent gets a `409` naming who took the ticket, so their screen rolls back instead of showing a claim that never happened. Every other open screen hears about the change over a live stream and refetches. [ARCHITECTURE.md](docs/ARCHITECTURE.md) walks through it with C4 diagrams.

## Trade-offs

Each row has a decision record with the alternatives and what would change our mind.

| We chose | Over | Because | What it costs |
|---|---|---|---|
| [**SQLite on one instance**](docs/adrs/0002-sqlite-single-instance.md) | Postgres | A small company's tickets fit one file: no server to run, a backup is a file copy, tests use the real engine | One writer at a time, one host, seconds of downtime per deploy |
| [**FastAPI**](docs/adrs/0001-backend-framework.md) | Django, Flask | Typed models give validation and the OpenAPI contract from one source, and async holds open streams cheaply | We bring our own structure and enforce it with tools |
| [**Optimistic locking**](docs/adrs/0004-concurrency-and-live-updates.md) | Locking a ticket while someone views it | No locks to expire or clean up after closed tabs | The UI must roll back and explain a conflict |
| [**Live updates over SSE, ids only**](docs/adrs/0004-concurrency-and-live-updates.md) | WebSockets, polling | Updates flow one way, and clients refetch through the normal API, so authorization lives in one place | The in-memory broker ties us to one process |
| [**Append-only history**](docs/adrs/0003-ticket-workflow-and-history.md) | Event sourcing | A full audit trail and time in each status, without replay machinery | Two rows per change, in one transaction |
| [**Integer ids and cursor pages**](docs/adrs/0005-identifiers-and-pagination.md) | UUIDs, offset pages | `#1042` is what people say out loud, and pages stay stable while tickets arrive | Signed-in users can guess how many tickets exist; no "jump to page 7" |
| [**A stateless token in an httpOnly cookie**](docs/adrs/0006-authentication-and-abuse-protection.md) | Server sessions | No session store, and page scripts can't read the token | A session can't be revoked before its 8 hours end |
| [**Feature slices**](docs/adrs/0007-feature-sliced-architecture.md) | Clean or hexagonal architecture | Nothing sits behind an interface waiting to be swapped | Some thin files in small features |
| [**Separate hosting for web and API**](docs/adrs/0009-hosting-and-delivery.md) | One container serving both | A UI release never restarts the API | Two pipelines, and the API must stay backward compatible |

What we left out on purpose, from Kubernetes to Redis, and what would bring each back: [0010-what-we-left-out.md](docs/adrs/0010-what-we-left-out.md).

## What you'll find here

| | | |
|:---:|---|---|
| 🤖 | **Built to be continued by agents** | [AGENTS.md](AGENTS.md), a [writing guide](docs/WRITING.md), decision records and tool-enforced boundaries let a new agent, or someone directing one, extend the system without bending its design |
| 🧱 | **Boundaries a tool checks** | import-linter and eslint-plugin-boundaries fail the build when one layer reaches into another |
| 🔗 | **One contract for both sides** | The web client, its types, its form validation and its test mocks are generated from the API's OpenAPI document, and CI fails when they drift |
| 🔒 | **Secure by default** | Argon2id hashing, httpOnly SameSite cookies, an Origin check on every write, rate limits on sign-in, and a demo mode that needs no password in the repository |
| 🧪 | **Tested at every layer, then loaded** | Unit, integration against a real SQLite file, component and in-browser end-to-end tests, plus k6 load tests and schema fuzzing on the bonus track |
| 📈 | **Observable from the start** | OpenTelemetry traces for requests and queries, and JSON logs carrying the trace id |
| 🌱 | **A lived-in demo** | About 60 seeded tickets over three weeks, so the first screen already looks like a working queue |

## Assumptions

The brief leaves a few product questions open. These are our answers, and [REQUIREMENTS.md](docs/REQUIREMENTS.md) has the full list.

- **Employees see only their own tickets;** support agents see all of them.
- **Accounts have one of two roles,** employee or support agent. Sign-up creates employees.
- **The workflow moves forward, and a resolved ticket can reopen.** A closed ticket is final.
- **Claiming a ticket assigns it** to the agent who claimed it.
- **The workload is small:** tens to a few hundred people, at most a few hundred tickets a week.

## Philosophy

**Small system, serious tooling.**<br>
No Kubernetes, no queues, no event sourcing. The ambition goes into what surrounds the code: checks that fail fast, a generated contract, tests at every layer.

**Decisions on paper.**<br>
Every choice that had a real alternative has a short record, including the things we decided not to build. A reviewer can disagree with a decision without having to guess at it.

**Docs for two readers.**<br>
Each document opens with a summary and a diagram for people, then gives agents the exact rules they need. Neither reader has to dig.

## Documentation

| Doc | Read it for |
|---|---|
| [REQUIREMENTS.md](docs/REQUIREMENTS.md) | What the brief asks for, and every assumption we made |
| [ARCHITECTURE.md](docs/ARCHITECTURE.md) | The system in C4 views, and how one change travels through it |
| [API.md](docs/API.md) | Endpoints, errors and the live update stream |
| [DATA.md](docs/DATA.md) | Tables, indexes, SQLite settings and the seed data |
| [DESIGN.md](docs/DESIGN.md) | The visual direction and design tokens |
| [TESTING.md](docs/TESTING.md) | Which test catches which risk |
| [ROADMAP.md](docs/ROADMAP.md) | The work packages and the schedule |
| [GLOSSARY.md](docs/GLOSSARY.md) | The domain words, in English and in the brief's Portuguese |
| [DETAILS.md](docs/DETAILS.md) | Extended material moved out of the docs above |
| [adrs/README.md](docs/adrs/README.md) | The decision records |
| [AGENTS.md](AGENTS.md) | How agents, and people, change this repository |

## Technologies

| &nbsp;&nbsp;&nbsp;&nbsp;&nbsp; | Technology | Used for |
|:---:|---|---|
| <img src="https://cdn.simpleicons.org/react" width="20" height="20" alt="" /> | React 19 and TypeScript | The web app, compiled with the React Compiler |
| <img src="https://cdn.simpleicons.org/tailwindcss" width="20" height="20" alt="" /> | Tailwind CSS and shadcn/ui | Styling and accessible components, themed from the design tokens |
| <img src="https://cdn.simpleicons.org/reactquery" width="20" height="20" alt="" /> | TanStack Query and Router | Server state, optimistic updates and filters kept in the URL |
| <img src="https://cdn.simpleicons.org/openapiinitiative" width="20" height="20" alt="" /> | Orval | Generates the client, types, form schemas and test mocks from the API contract |
| <img src="https://cdn.simpleicons.org/fastapi" width="20" height="20" alt="" /> | FastAPI and Pydantic | The API, its validation and its OpenAPI document |
| <img src="https://cdn.simpleicons.org/sqlalchemy" width="20" height="20" alt="" /> | SQLAlchemy and Alembic | Typed queries and migrations |
| <img src="https://cdn.simpleicons.org/sqlite" width="20" height="20" alt="" /> | SQLite | The database, one file in WAL mode |
| <img src="https://cdn.simpleicons.org/pytest" width="20" height="20" alt="" /> | pytest and Vitest | API and web tests |
| <img src="https://playwright.dev/img/playwright-logo.svg" width="20" height="20" alt="" /> | Playwright | End-to-end tests in a real browser |
| <img src="https://cdn.simpleicons.org/k6" width="20" height="20" alt="" /> | k6 | Load tests on the ticket list |
| <img src="https://cdn.simpleicons.org/opentelemetry" width="20" height="20" alt="" /> | OpenTelemetry | Traces and logs |
| <img src="https://cdn.simpleicons.org/docker" width="20" height="20" alt="" /> | Docker | The API image and the local stack |
| <img src="https://cdn.simpleicons.org/githubactions" width="20" height="20" alt="" /> | GitHub Actions | Every check on every pull request, and both deploys |

## What's inside

```text
.
├── api/             # FastAPI app: core, auth and tickets features, migrations, tests
├── web/             # React app: app shell, features, shared UI, generated client
├── e2e/             # Playwright tests against the full stack
├── load/            # k6 load tests
├── infra/           # deploy config for the API host
├── docs/            # requirements, architecture, decisions, design and specs
└── AGENTS.md        # the rules every coding agent follows here
```

## Getting started

You need Docker, [uv](https://docs.astral.sh/uv/) and [pnpm](https://pnpm.io/).

```bash
make dev      # the full stack in Docker Compose, with seed data and demo sign-in
make check    # every gate: format, lint, types, boundaries, contract, tests
```

Open the web app and pick **Continue as employee** or **Continue as support agent** to try both sides of the workflow.

## With more time

- **Revocable sessions,** with short-lived access tokens and refresh tokens.
- **Resolution confirmation,** so the employee accepts a fix before the ticket closes.
- **Comments and attachments** on tickets.
- **Business-hour SLAs** and notifications on status changes.
- **Full-text search** with SQLite's built-in FTS5, before any search engine.
- **Postgres and a second API instance,** following the exit path in the [SQLite decision](docs/adrs/0002-sqlite-single-instance.md).

The full list is in [ROADMAP.md](docs/ROADMAP.md).

## Where it started

<p align="center">
  <img src="docs/images/whiteboard.jpg" width="80%" alt="The first architecture sketch on a whiteboard: React 19 and TypeScript on the left, an undecided Python backend in the middle, SQLite on the right, and Orval bridging them" />
</p>

The first sketch, drawn on a whiteboard before any code. The backend box marked `???` became FastAPI, and the planned hosting became GitHub Pages plus an API host in São Paulo.

## License

[MIT](LICENSE)
