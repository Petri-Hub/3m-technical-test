# Roadmap

What we build, in what order, and who builds it. Deadline: **Sunday 2026-12-20, end of day (BRT)**. The scope comes from [REQUIREMENTS.md](REQUIREMENTS.md), and the decisions behind each item are in [adr/](adr/).

## How the work flows

- **Two tracks that never mix.** The main track is what the brief requires plus the quality that makes it production-grade. The bonus track holds extras that start only after the main-track item they depend on is merged. Each package is one agent, one branch and one pull request. Branches are named `m5/tickets-api` or `b1/k6-load-test`, and each PR carries a `main track` or `bonus track` label.
- **Roles.** Opus (the orchestrating agent) designs, writes contracts and reviews diffs. Gemini Neon implements packages in their own worktrees. Gemini Hydrogen runs checks and first-pass reviews. Petri reviews and approves every PR and makes the open decisions.
- **Done means:** `make check` passes, new behavior has tests, the docs and `AGENTS.md` match the change, and the PR description says what changed and why. A decision that changed gets a new ADR.

## Main track

| Id | Package | Depends on | Owner |
|---|---|---|---|
| R1 | Adversarial review of the plan: requirements, ADRs, this roadmap. Keep, cut or change before code starts | — | Gemini Carbon, then Opus and Petri |
| M0 | Repository bootstrap: git, GitHub, `AGENTS.md`, `CLAUDE.md`, Makefile, editor settings | — | Opus |
| M1 | API skeleton: uv project, app factory, settings, SQLite engine and pragmas, Alembic, `/health`, Problem Details, ruff, mypy, pytest, import-linter, Dockerfile | M0 | Neon |
| M2 | Web skeleton: Vite, React 19, strict TypeScript, React Compiler, Tailwind v4, shadcn theme with dark mode, TanStack Router and Query, ESLint with boundaries, Prettier, Vitest with MSW, Orval config | M0 | Neon |
| M3 | Contract and schema: `docs/API.md`, Pydantic schemas, stubbed routes, SQLAlchemy models, the initial migration, exported `openapi.json`, generated client | M1, M2 | Opus designs, Neon implements |
| M4 | Auth API: register, sign in, sign out, current user, Argon2id, JWT cookie, role checks, rate limits, demo sign-in | M3 | Neon |
| M5 | Tickets API: create, list with filters, sort and cursors, detail with history, transitions with version checks | M3 | Neon |
| M6 | Live updates API: event broker and `GET /events` | M5 | Neon |
| M7 | Web auth: sign-in and registration screens, session handling, app shell, theme toggle | M3 | Neon |
| M8 | Web tickets: table with filters and sort kept in the URL, create form | M3 | Neon |
| M9 | Web ticket detail: history timeline, status actions with optimistic updates and conflict handling | M8 | Neon |
| M10 | Web live updates: a hook that turns SSE events into query invalidations | M6, M9 | Neon |
| M11 | Observability: OpenTelemetry traces for FastAPI and SQLAlchemy, JSON logs with trace ids, optional OTLP export, a Compose profile with Grafana LGTM | M1 | Neon |
| M12 | CI and delivery: API and web checks, contract drift check, image build to GHCR, GitHub Pages deploy | M1, M2 | Neon |
| M13 | Seed data and demo mode | M4, M5 | Neon |
| M14 | Deploy the API to the chosen host, with DNS and TLS | M12, [ADR-0009](adr/0009-hosting-and-delivery.md) | Neon and Petri |
| M15 | Docs: the README the brief asks for (D-3), plus ARCHITECTURE, DESIGN, TESTING and DEPLOYMENT, kept current | Ongoing | Opus and Neon |
| R2 | Adversarial review of the code, then a final QA pass on the deployed app | M14 | Reviewer model, then Opus and Petri |

## Bonus track

| Id | Package | Depends on | Owner |
|---|---|---|---|
| B1 | k6 load test in TypeScript against the list endpoints, with results in `docs/PERFORMANCE.md` | M5, M13 | Neon |
| B2 | Playwright smoke tests (create a ticket, move its status, see the history) run in CI against Docker Compose | M9 | Neon |
| B3 | Kanban board: drag and drop that follows the state machine, with paginated columns | M9 | Neon |
| B4 | Terraform for the API host, only if AWS Lightsail is chosen | [ADR-0009](adr/0009-hosting-and-delivery.md) | Neon |
| B5 | Schemathesis fuzzing of every endpoint from the OpenAPI document, as described in [TESTING.md](TESTING.md). Docs: <https://schemathesis.readthedocs.io> | M4, M5 | Neon |

## Timeline

| When (BRT) | Goal |
|---|---|
| Saturday evening | R1, then M0 to M3: skeletons and the contract, so everything after can run in parallel |
| Saturday night to Sunday morning | M4, M5, M7, M8, M11 and M12 in parallel |
| Sunday by 12:00 | API host decided. M6, M9, M10 and M13, then B1 to B3 |
| Sunday afternoon | M14 deploy, M15 docs, R2 |
| Sunday night | Submit |

## Later

Not for this deadline. These feed the README's "what we would improve with more time".

- Token revocation, or short-lived tokens with refresh.
- Employees confirm or reject a resolution before the ticket closes.
- Reassigning and unassigning tickets.
- Comments and attachments on tickets.
- SLA timers that count business hours in the responsible team's time zone, and hand-off between regions.
- Notifications by email or chat.
- Text search with SQLite FTS5.
- Portuguese and Spanish UI.
- AI-suggested category and priority on new tickets, confirmed by a person.
- Postgres and a second instance, following the way out in [ADR-0002](adr/0002-sqlite-single-instance.md).
- An accessibility audit against WCAG 2.2.
- Off-site backups of the database file.

## Open decisions

| Decision | Needed by | Where |
|---|---|---|
| API host: AWS Lightsail with Terraform (current lean), Fly.io or Northflank | Sunday 12:00 | [ADR-0009](adr/0009-hosting-and-delivery.md) |
| Final subdomain names. There's no fallback domain, so the `.zip` risk is accepted unless we buy one | M14 | [ADR-0009](adr/0009-hosting-and-delivery.md) |
| Visual direction for `docs/DESIGN.md` | M2 | — |
| The model for the code review before release | R2 | — |
