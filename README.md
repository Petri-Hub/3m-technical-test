<h1 align="center">🎫 Helpdesk</h1>

<br>

<h3 align="center">An internal support-ticket portal built with React, FastAPI and SQLite.<br>Documented and checked so people and coding agents can safely continue it</h3>

<p align="center">
  <img alt="Python 3.14" src="https://img.shields.io/badge/Python-3.14-3776AB?logo=python&logoColor=white" /> <img alt="React 19" src="https://img.shields.io/badge/React-19-20232A?logo=react&logoColor=61DAFB" /> <a href="LICENSE"><img alt="License" src="https://img.shields.io/github/license/Petri-Hub/3m-technical-test" /></a> <a href="https://github.com/Petri-Hub/3m-technical-test/commits/main"><img alt="Last commit" src="https://img.shields.io/github/last-commit/Petri-Hub/3m-technical-test" /></a>
</p>

<br>

## About

> **TL;DR:** a 3M technical test: a ticketing platform for internal support, with a FastAPI and SQLite backend and a React 19 frontend. Employees open tickets, a support agent claims each one and works it through a fixed workflow as its assignee, and every open screen sees each change as it happens.

## Direction

> *"…código limpo e bem-organizado que reflita como você escreveria software de produção."*
>
> The brief asks for clean, well-organized code that reflects how you would write production software.

Every part of this repository follows that line, read as: build it as if it were going to production. Three principles came out of it.

**Real engineering, sized to the problem.**<br>
Over-engineering was the trap to avoid. The basics every production project needs are there from the first commit: CI on every pull request, formatting, linting, strict types, regression tests at every layer, security defaults and automated deploys. Anything beyond that had to solve a real problem of this system, which is why one SQLite file beats a Postgres server here, and why there is no Kubernetes, queue or cache.

**Ready for AI agents.**<br>
The repository is set up so coding agents can work in it as safely as people do: an [AGENTS.md](AGENTS.md) they read before anything else, rules for Claude Code that load only for the part of the code being changed, docs written for both readers, and automated checks that catch an agent's mistakes before anyone reviews them. Someone non-technical could direct an agent to extend it without breaking the design.

**Built to last.**<br>
It's built as if it had to run for months, maintained by people who weren't here when it started. Every decision is written down with the alternatives that lost. It also comes with what a long-lived system ends up needing and a quick prototype usually skips: load tests that show how much traffic it handles, schema fuzzing that throws unexpected input at every endpoint, and telemetry that shows what happens once it's live. Each one is part of the repository and documented.

## Showcase

<!-- To add the video: drag the .mp4 into this file in GitHub's web editor. GitHub uploads it and inserts a user-attachments link that plays inline. -->

<p align="center"><i>🎬 A short walkthrough lands here once the app runs: an employee opens a ticket, two agents race to claim it, and every open screen updates live.</i></p>

## How it works

<p align="center">
  <img src="docs/images/how-it-works.svg" alt="Employees and support agents use the web app, a static React site on GitHub Pages. It calls the FastAPI service over REST with a session cookie, and FastAPI streams live changes back over SSE. FastAPI handles auth, tickets and the workflow inside the API host's one container, reads and writes one SQLite file on a persistent volume, and can send traces to an optional OpenTelemetry collector." />
</p>

**A ticket moves through four statuses.** An employee opens a ticket with a title, description, category and priority, and it starts as Open. A support agent claims it, which moves it to In progress and makes them its assignee. The assignee works it, resolves it and finally closes it. A resolved ticket can go back to In progress if the fix didn't hold, and a closed one is final. Every move is recorded in the ticket's history with who made it and when.

**Each side sees what it needs.** Employees see only the tickets they opened. Support agents see the whole queue, filter and sort it, and are the only ones who change a ticket's status. Both sign in with an email and password, and a demo mode signs in with one click.

**The web app is a static React app, and everything else happens in the API.** The browser loads the app from GitHub Pages and calls a REST API built with FastAPI. The API checks who is asking, applies the workflow rules and keeps every user, ticket and history entry in one SQLite file. [API.md](docs/API.md) lists the endpoints.

**Everyone works on the same live queue.** When a ticket changes, the API tells every open screen over a live stream, and each one reloads what it shows. If two agents claim the same ticket at once, the first one wins and the second is told who took it, so nobody works a ticket twice. [ARCHITECTURE.md](docs/ARCHITECTURE.md) goes deeper, in C4 views.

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

| We chose | Over | Because | What it costs | Decision record |
|---|---|---|---|---|
| **SQLite on one instance** | Postgres | A small company's tickets fit in one file, with no database server to run | One host and one writer at a time, and none of Postgres' extensions | [0002-sqlite-single-instance.md](docs/adrs/0002-sqlite-single-instance.md) |
| **FastAPI** | Django, Flask | Typed models give the validation and the API contract from the same code, and async suits live streams | No admin, auth or ORM in the box, so we pick and wire those ourselves | [0001-backend-framework.md](docs/adrs/0001-backend-framework.md) |
| **Optimistic locking** | Locking a ticket while someone views it | Nothing to lock, expire or clean up | A conflict shows up only after the agent acts, so the UI has to roll back | [0004-concurrency-and-live-updates.md](docs/adrs/0004-concurrency-and-live-updates.md) |
| **Live updates over SSE** | WebSockets, polling | Updates only flow from server to browser, over plain HTTP | An open connection per tab, and the API stays one process | [0004-concurrency-and-live-updates.md](docs/adrs/0004-concurrency-and-live-updates.md) |
| **Append-only history** | Event sourcing | A full audit trail without rebuilding state from events | A ticket can't be replayed into its past states | [0003-ticket-workflow-and-history.md](docs/adrs/0003-ticket-workflow-and-history.md) |
| **Integer ids and cursor pages** | UUIDs, page numbers | `#1042` is what people say, and pages stay stable while tickets arrive | Ids hint at how many tickets exist, and there's no jumping to page 7 | [0005-identifiers-and-pagination.md](docs/adrs/0005-identifiers-and-pagination.md) |
| **A token in an httpOnly cookie** | Server sessions | No session store to run | A session can't be ended before it expires | [0006-authentication-and-abuse-protection.md](docs/adrs/0006-authentication-and-abuse-protection.md) |
| **A client generated from the API contract** | A hand-written client | The web app can't drift from the API | One more build step, and generated code in diffs | [0008-frontend-stack-and-api-contract.md](docs/adrs/0008-frontend-stack-and-api-contract.md) |
| **Separate hosting for web and API** | One container | A UI release never restarts the API | Two deploys that must stay compatible | [0009-hosting-and-delivery.md](docs/adrs/0009-hosting-and-delivery.md) |
| **Feature slices** | Clean or hexagonal architecture | Nothing to swap, so no interfaces to maintain | Some thin files in small features | [0007-feature-sliced-architecture.md](docs/adrs/0007-feature-sliced-architecture.md) |

Kubernetes, Redis, Elasticsearch and the other things we left out on purpose, with what would bring each back, are in [0010-what-we-left-out.md](docs/adrs/0010-what-we-left-out.md).

## Assumptions

The brief leaves some product questions open. [REQUIREMENTS.md](docs/REQUIREMENTS.md) lists all of them with our answers.

- **There are accounts, though the brief doesn't ask for them,** because the two roles have different powers and the history must say who did what. A demo mode signs in with one click.
- **Employees see only their own tickets.** Support agents see all tickets, and only they change status. Sign-up creates employees; support accounts come from the seed data.
- **The workflow moves forward, and a resolved ticket can reopen.** Claiming a ticket makes the agent its assignee, and a closed ticket is final.
- **Priority sorts by urgency, Urgent first,** not alphabetically. Categories are IT, Facilities, HR and Other.
- **The workload is small:** tens to a few hundred people and at most a few hundred tickets a week.

## Without a team to ask

The brief is short and generic, and there was no team to ask what matters most. So some pieces here are bets on a likely scenario rather than requirements, and each one is really a suggestion I'd confirm with the team first. Shipping with fewer of them would be faster.

| Piece | Here because | I'd drop it if |
|---|---|---|
| **k6 load tests** | They show how much traffic the API handles before anyone tunes it | No performance work is planned |
| **Playwright end-to-end tests** | They're the only check that the real app and the real API work together | The portal is an experiment that may be thrown away |
| **Live updates over SSE** | Agents sharing one queue never act on a stale ticket | Each agent works a separate queue, so stale data costs little |
| **OpenTelemetry** | Slow requests and errors are visible once it's live | Nobody will be watching the traces |
| **Schema fuzzing** | It finds inputs that crash the API before users do | Only our own app ever calls the API |
| **Our own accounts** | The two roles need different powers, and the history needs a name | The company already has single sign-on to plug into |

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
├── api/             # the FastAPI app and its tests
├── web/             # the React app and its tests
├── e2e/             # browser tests for the whole stack
├── load/            # load tests (bonus track)
├── infra/           # deploy config for the API host
├── docs/            # requirements, architecture, decisions and specs
└── AGENTS.md        # the rules every coding agent follows here
```

## With more time

- **Revocable sessions,** with short-lived access tokens and refresh tokens.
- **Reassigning tickets.** Today whoever claims a ticket stays its assignee.
- **Resolution confirmation,** so the employee accepts a fix before the ticket closes.
- **Comments and attachments** on tickets.
- **Business-hour SLAs** and notifications on status changes.
- **Full-text search** with SQLite's built-in FTS5, before any search engine.
- **Off-site backups.**
- **Postgres and a second API instance,** if the load ever needs them.

## Where it started

<p align="center">
  <img src="docs/images/whiteboard.jpg" width="100%" alt="The first architecture sketch on a whiteboard: React 19 and TypeScript on the left, an undecided Python backend in the middle, SQLite on the right, and Orval bridging them" />
</p>

The first sketch, drawn before any code. The backend box marked `???` became FastAPI. Three ideas got simpler on the way: Render became split hosting, Gitflow became short-lived branches into `main`, and UUIDv7 became plain integer ids.

## License

This repository is licensed under the [MIT License](LICENSE).
