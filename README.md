<h1 align="center">🎫 Helpdesk</h1>

<br>

<h3 align="center">An internal support-ticket portal built with React, FastAPI and SQLite.<br>Documented and checked so people and coding agents can safely continue it</h3>

<p align="center">
  <img alt="Python 3.14" src="https://img.shields.io/badge/Python-3.14-3776AB?logo=python&logoColor=white" /> <img alt="React 19" src="https://img.shields.io/badge/React-19-20232A?logo=react&logoColor=61DAFB" /> <a href="LICENSE"><img alt="License" src="https://img.shields.io/github/license/Petri-Hub/3m-technical-test" /></a> <a href="https://github.com/Petri-Hub/3m-technical-test/commits/main"><img alt="Last commit" src="https://img.shields.io/github/last-commit/Petri-Hub/3m-technical-test" /></a>
</p>

<br>

## About

> **TL;DR:** a 3M technical test: a ticketing platform for internal support, with a FastAPI and SQLite backend and a React 19 frontend. Employees open tickets, a support agent claims each one and works it through a fixed workflow as its assignee, and every open screen sees each change as it happens.

## Showcase

https://github.com/user-attachments/assets/28e67330-b0b3-41f5-b1c2-a321e64e88a3

<p align="center"><i>A 36-second walkthrough: an employee describes a problem from their home page, then a support agent finds it with search, raises its priority, claims it and resolves it.</i></p>

| Sign in | Employee home |
|---|---|
| <img src="docs/images/showcase/sign-in.png" width="100%" alt="The sign-in page: an email and password form, one-click demo buttons for an employee and a support agent, and the Helpdesk brand panel on a grid" /> | <img src="docs/images/showcase/employee-home.png" width="100%" alt="An employee's home: a greeting, a What's wrong composer with category and priority on the right, and their recent tickets as cards filtered to Open" /> |

| Ticket queue | Ticket detail |
|---|---|
| <img src="docs/images/showcase/ticket-list.png" width="100%" alt="The support queue: a search box and filters above a table with status and priority badges, category icons, reporters and assignees" /> | <img src="docs/images/showcase/ticket-detail.png" width="100%" alt="A ticket's page: description and a history with avatars on the left, and the Resolve action with editable priority and category on the right" /> |

## Direction

> *"…código limpo e bem-organizado que reflita como você escreveria software de produção."*

**Built to last, on purpose.**<br>
The brief asks for production-quality code but doesn't say how long the system will live, how many people will change it or how much it has to grow. I built it as if a team would maintain it for years, so parts of it go beyond what a portal this size needs today: live updates, the generated API client, the decision records and the rules for coding agents. The runtime stays small, with one process and one SQLite file. For a short-lived internal tool I would drop most of those extras and keep the core: typed validation, the workflow rules, tests against a real database and CI. Where that line falls depends on context the brief doesn't give, and it's the first thing I'd settle with the team.

**Tailored to work with AI agents.**<br>
An AGENTS.md that agents read first, rules for Claude Code that load for the code being changed, and automated checks that catch an agent's mistakes, so anyone can direct an agent to extend it without breaking the design.

**Documented to last.**<br>
Written to be maintained for months by people who weren't here: every decision is recorded with the alternatives that lost, and every doc opens with a short summary for people before the exact rules agents need.

## How it works

<p align="center">
  <img src="docs/images/how-it-works.svg" width="100%" alt="An employee opens a ticket, which starts as Open. A support agent claims it, which moves it to In progress and makes them its assignee. The assignee resolves it, then closes it, and a resolved ticket can be reopened back to In progress if the fix didn't hold." />
</p>

**A ticket moves through four statuses.** An employee opens a ticket with a title, description, category and priority, and it starts as Open. A support agent claims it, which moves it to In progress and makes them its assignee. The assignee works it, resolves it and finally closes it. A resolved ticket can go back to In progress if the fix didn't hold, and a closed one is final. Every move is recorded in the ticket's history with who made it and when.

**Each side sees what it needs.** Employees see only the tickets they opened. Support agents see the whole queue, filter and sort it, and are the only ones who change a ticket's status. Both sign in with an email and password, and a demo mode signs in with one click.

## Architecture

<p align="center">
  <img src="docs/images/architecture.svg" width="100%" alt="Employees and support agents use the web app, a static React site on GitHub Pages. It calls the FastAPI service over REST with a session cookie, and FastAPI streams live changes back over SSE. FastAPI handles auth, tickets and the workflow inside the API host's one container, reads and writes one SQLite file on a persistent volume, and can send traces to an optional OpenTelemetry collector." />
</p>

**The web app is a static React app, and everything else happens in the API.** The browser loads the app as static files and calls a REST API built with FastAPI. The API checks who is asking, applies the workflow rules and keeps every user, ticket and history entry in one SQLite file.

**Everyone works on the same live queue.** When a ticket changes, the API tells every open screen over a live stream, and each one reloads what it shows. If two agents claim the same ticket at once, the first one wins and the second is told who took it, so nobody works a ticket twice.

**One contract keeps the two apps in step.** FastAPI generates the OpenAPI document from its Pydantic models, and Orval turns it into the web app's typed client, hooks, form schemas and test mocks. CI fails when the two drift apart, so a changed endpoint breaks the build instead of someone's screen.

**Both apps are cut by feature, not by layer.** Each feature, `auth` and `tickets`, keeps what it needs in one folder, features never import each other, and shared code lives in one place. Linters enforce those boundaries, so crossing one fails the build.

### API

A request goes through the router, which speaks HTTP only, then the service, which applies the rules inside one transaction, then the repository, which runs the queries. Failures are raised as exceptions and come back to the browser as Problem Details (RFC 9457).

```mermaid
flowchart LR
    Browser --> Router["Router<br/>HTTP only"]
    Router --> Service["Service<br/>rules and transactions"]
    Service --> Repository["Repository<br/>queries"]
    Repository --> Models["Models<br/>tables"]
    Models --> SQLite[("SQLite")]
```

```text
api/
├── src/helpdesk/
│   ├── main.py                  # create_app(): the one place the app is wired
│   ├── core/                    # settings, database, security, errors and the live stream
│   │
│   ├── features/
│   │   ├── auth/                # accounts, sign-in and demo sign-in
│   │   ├── health/              # GET /health
│   │   └── tickets/
│   │       ├── router.py        # the endpoints, HTTP only
│   │       ├── service.py       # the rules and the transactions
│   │       ├── workflow.py      # the allowed status moves
│   │       ├── repository.py    # the queries
│   │       ├── models.py        # the tables
│   │       ├── schemas.py       # request and response models
│   │       └── errors.py        # version conflict, not editable, invalid move
│   │
│   └── seed/                    # demo users and tickets for an empty database
│
├── migrations/                  # Alembic migrations
└── tests/                       # unit tests, and integration tests against a real SQLite file
```

### Web

A page owns its route: it reads the URL and fetches the data. Components only render what they are given, hooks hold the server state and its optimistic updates, and model files hold plain logic with no React in them. Tests sit next to the file they cover.

```mermaid
flowchart LR
    URL["URL<br/>filters, sort, page"] --> Page["Page<br/>owns the route"]
    Page --> Components["Components<br/>render only"]
    Page --> Hooks["Hooks<br/>server state"]
    Hooks --> Client["Generated client<br/>from the contract"]
    Client --> API
    API -. "live updates" .-> Hooks
```

```text
web/
├── src/
│   ├── app/                     # wiring: routes, providers and theme
│   │   ├── router.tsx           # every route and the schema of its search params
│   │   ├── providers.tsx        # TanStack Query and the theme
│   │   ├── theme.css            # design tokens for light and dark
│   │   └── layouts/             # the app shell and the signed-in and guest guards
│   │
│   ├── features/
│   │   ├── auth/                # sign-in, registration, demo sign-in and the user menu
│   │   └── tickets/
│   │       ├── pages/           # one per route: the queue, a new ticket, a ticket
│   │       ├── components/      # table, filters, form, history timeline and actions
│   │       ├── hooks/           # optimistic edits and status changes, live updates
│   │       └── model/           # workflow rules, the URL search schema and labels
│   │
│   ├── shared/
│   │   ├── ui/                  # shadcn components, restyled with square corners
│   │   ├── hooks/               # useServerEvents for the live stream
│   │   └── lib/                 # apiFetch, ApiError and the Problem Details helpers
│   │
│   └── api/                     # generated by Orval from the contract, never edited by hand
│
└── plugins/                     # the Vite plugin that writes the Content Security Policy
```

## Trade-offs

Every choice here gave something up. Each row names what we picked, what we set aside, why, and what it costs, and links the record with the full reasoning.

| We chose | Over | Because | What it costs | Decision record |
|---|---|---|---|---|
| **SQLite on one instance** | Postgres | A small company's tickets fit in one file, with no database server to run | One host and one writer at a time, and none of Postgres' extensions | [0002-sqlite-single-instance.md](docs/adrs/0002-sqlite-single-instance.md) |
| **FastAPI** | Django, Flask | Typed models give the validation and the API contract from the same code, and async suits live streams | No admin, auth or ORM in the box, so we pick and wire those ourselves | [0001-backend-framework.md](docs/adrs/0001-backend-framework.md) |
| **Optimistic locking** | Pessimistic locking | Nothing to lock, expire or clean up | A conflict shows up only after the agent acts, so the UI has to roll back | [0004-concurrency-and-live-updates.md](docs/adrs/0004-concurrency-and-live-updates.md) |
| **Live updates over SSE** | WebSockets, polling | Updates only flow from server to browser, over plain HTTP | An open connection per tab, and the API stays one process | [0004-concurrency-and-live-updates.md](docs/adrs/0004-concurrency-and-live-updates.md) |
| **Append-only history** | Event sourcing | A full audit trail without rebuilding state from events | A ticket can't be replayed into its past states | [0003-ticket-workflow-and-history.md](docs/adrs/0003-ticket-workflow-and-history.md) |
| **Integer ids and offset pagination** | UUIDs, cursor pagination | `#1042` is what people say, and numbered pages are simpler and fit a table | Ids hint at how many tickets exist, and rows can shift between pages while tickets change | [0005-identifiers-and-pagination.md](docs/adrs/0005-identifiers-and-pagination.md) |
| **Stateless JWT authentication** | Server-side sessions | No session store to run | A session can't be ended before it expires | [0006-authentication-and-abuse-protection.md](docs/adrs/0006-authentication-and-abuse-protection.md) |
| **OpenAPI-generated client (Orval)** | A hand-written client | The web app can't drift from the API | One more build step, and generated code in diffs | [0008-frontend-stack-and-api-contract.md](docs/adrs/0008-frontend-stack-and-api-contract.md) |
| **A single-page app built with Vite** | Next.js | An internal tool behind sign-in needs neither server rendering nor SEO | The first visit loads the whole app before anything shows | [0008-frontend-stack-and-api-contract.md](docs/adrs/0008-frontend-stack-and-api-contract.md) |
| **Filters, sort and page in the URL** | A client store such as Redux | Links can be shared, and the back button and a reload keep the view | Every search param needs a schema on its route | [0008-frontend-stack-and-api-contract.md](docs/adrs/0008-frontend-stack-and-api-contract.md) |
| **Feature-sliced architecture** | Clean or hexagonal architecture | Nothing to swap, so no interfaces to maintain | Some thin files in small features | [0007-feature-sliced-architecture.md](docs/adrs/0007-feature-sliced-architecture.md) |
| **Tests against a real database** | Mocking our own code | They catch real SQL, locking and migration bugs | A slower suite than pure unit tests | [TESTING.md](docs/TESTING.md) |
| **Rules for coding agents, enforced by tools** | Agents with no project rules | Code from every agent follows one style and one architecture | About 2,200 lines of rules to keep in step with the code | [0011-coding-agents-and-enforced-rules.md](docs/adrs/0011-coding-agents-and-enforced-rules.md) |

## Assumptions

The brief leaves some product questions open. [REQUIREMENTS.md](docs/REQUIREMENTS.md) lists all of them with our answers.

- **There are accounts, though the brief doesn't ask for them,** because the two roles have different powers and the history must say who did what. A demo mode signs in with one click.
- **Employees see only their own tickets.** Support agents see all tickets, and only they change status. Sign-up creates employees; support accounts come from the seed data.
- **The workflow moves forward, and a resolved ticket can reopen.** Claiming a ticket makes the agent its assignee, and a closed ticket is final.
- **Reporters can edit their own tickets while they are Open.** Once a support agent claims a ticket, its details are locked, and every edit is recorded in the ticket's history.
- **Priority sorts by urgency, Urgent first,** not alphabetically. Categories are IT, Facilities, HR and Other.
- **The workload is small:** tens to a few hundred people and at most a few hundred tickets a week.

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
| <img src="https://cdn.simpleicons.org/reactquery" width="20" height="20" alt="" /> | TanStack Query and Router | Server state, optimistic updates, and filters, sort and page kept in the URL |
| <img src="https://cdn.simpleicons.org/openapiinitiative" width="20" height="20" alt="" /> | Orval | The client, types, form schemas and test mocks, generated from the API contract |
| <img src="https://cdn.simpleicons.org/fastapi" width="20" height="20" alt="" /> | FastAPI and Pydantic | The API, its validation and its OpenAPI document |
| <img src="https://cdn.simpleicons.org/sqlalchemy" width="20" height="20" alt="" /> | SQLAlchemy and Alembic | Typed queries and migrations |
| <img src="https://cdn.simpleicons.org/sqlite/0F80CC" width="20" height="20" alt="" /> | SQLite | The database |
| <img src="https://cdn.simpleicons.org/pytest" width="20" height="20" alt="" /> | pytest and Vitest | API and web tests |
| <img src="https://playwright.dev/img/playwright-logo.svg" width="20" height="20" alt="" /> | Playwright | Browser tests against the full stack |
| <img src="https://cdn.simpleicons.org/opentelemetry/F5A800" width="20" height="20" alt="" /> | OpenTelemetry | Traces for requests and queries, and logs that carry the trace id |
| <img src="https://cdn.simpleicons.org/docker" width="20" height="20" alt="" /> | Docker | The API image and the local stack |
| <img src="https://cdn.simpleicons.org/githubactions" width="20" height="20" alt="" /> | GitHub Actions | The checks on every pull request, the API image and the web build |

## What's inside

```text
.
├── api/             # the FastAPI app and its tests
├── web/             # the React app and its tests
├── contract/        # the OpenAPI document both apps are built against
├── e2e/             # browser tests for the whole stack
├── docs/            # requirements, architecture, decisions and specs
└── AGENTS.md        # the rules every coding agent follows here
```

## Run it locally

You need Docker. `make dev` builds and starts the whole stack in demo mode with about 60 seeded tickets: the web app on [localhost:5173](http://localhost:5173) and the API on [localhost:8000](http://localhost:8000/docs). Pick a demo account on the sign-in page to enter as an employee or a support agent in one click.

| Command | What it does | Needs |
|---|---|---|
| `make dev` | Runs the web app and the API in Docker Compose, with demo mode and seed data | Docker |
| `make check` | Runs every gate except the browser tests: format, lint, types, import boundaries, contract drift, and the API and web tests | uv and pnpm |
| `make e2e` | Runs the Playwright tests against a fresh Compose stack, then tears it down | Docker and pnpm |

## With more time

This project wasn't built over a free weekend. **I was away from home on some of the days, so a few things were left out, and there is still plenty I would improve in the codebase.**

### For the code

- **A deeper pass on code quality in the backend and the frontend.** Much of this code was written with AI agents, and it meets about 70% of my own standard. I would clean up the generated parts that are longer, more repetitive or more indirect than they need to be.
- **SOLID, DRY and KISS across the whole codebase,** with smaller modules that each do one job, one place for each rule, and the simplest code that does the work.

### For the project

- **Off-site backups,** copying the SQLite file to cloud storage on a schedule, so a lost disk or a bad deploy never loses the tickets.
- **Ranked full-text search,** moving today's simple text match to SQLite's built-in FTS5, so results come back by relevance and match whole words in a ticket's title or description.
- **Comments and attachments,** so employees and support agents can talk on a ticket and upload screenshots, photos or logs to it.
- **A Kanban board,** with a column for each status, so the support team sees the whole queue at a glance and moves a ticket by dragging its card to the next column.

## Where it started

<p align="center">
  <img src="docs/images/whiteboard.jpg" width="100%" alt="The first architecture sketch on a whiteboard: React 19 and TypeScript on the left, an undecided Python backend in the middle, SQLite on the right, and Orval bridging them" />
</p>

The first sketch, drawn before any code. The backend box marked `???` became FastAPI. Three ideas got simpler on the way: Render became split hosting, Gitflow became short-lived branches into `main`, and UUIDv7 became plain integer ids.

## License

This repository is licensed under the [MIT License](LICENSE).
