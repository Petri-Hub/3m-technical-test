# Roadmap

## 🎯 In short

This roadmap orders every work package from initial planning to final QA against the **Sunday 2026-12-20 end-of-day (BRT)** deadline. Adversarial plan review (R1) is complete and its design updates are already reflected across `docs/`. Work splits into two isolated tracks: a `🔵 Main` track delivering all required functionality and end-to-end verification, and a `🟡 Bonus` track for optional enhancements built only after their main-track dependencies merge.

## 🔄 How the work flows

- **Two tracks that never mix.** `🔵 Main` delivers everything the brief asks for plus the engineering rigor that makes it production-grade. `🟡 Bonus` holds extras that begin only after the main-track package they depend on is merged.
- **One package, one agent, one PR.** Each package runs on its own branch (for example `m5/tickets-api` or `b1/k6-load-test`) and merges through a pull request labeled `main track` or `bonus track`.
- **Clear roles.** Opus (the orchestrating agent) designs, writes contracts and reviews diffs. Gemini Neon implements packages in isolated worktrees. Gemini Hydrogen runs checks and first-pass reviews. Petri reviews and approves every PR and makes all open decisions.
- **Definition of done.** `make check` passes, new behavior has tests, docs and `AGENTS.md` stay current, and the PR description explains what changed and why. Any changed architectural decision gets a new ADR.

## 🗺️ Dependency map

```mermaid
flowchart LR
    classDef main fill:#1d4ed8,stroke:#1e3a8a,color:#ffffff
    classDef bonus fill:#b45309,stroke:#78350f,color:#ffffff

    M0["M0 Bootstrap"]:::main
    D1["D1 Design"]:::main
    M1["M1 API skeleton"]:::main
    M2["M2 Web skeleton"]:::main
    M3["M3 Contract & shell"]:::main
    API["M4 Auth API · M5 Tickets API"]:::main
    WEB["M7 Web auth · M8 List · M9 Detail"]:::main
    M610["M6 Live SSE · M10 Seed"]:::main
    OPS["M11 OTel · M12 CI & Pages"]:::main
    M13["M13 Playwright E2E"]:::main
    SHIP["M14 Deploy · M15 Docs · R2 QA"]:::main
    B124["B1 k6 · B2 Kanban · B4 Fuzz"]:::bonus
    B35["B3 Terraform · B5 LGTM"]:::bonus

    M0 --> M1
    M0 --> M2
    D1 --> M2
    M1 --> M3
    M2 --> M3
    M1 --> OPS
    M2 --> OPS
    M3 --> API
    M3 --> WEB
    API --> M610
    WEB --> M610
    M610 --> M13
    OPS --> SHIP
    M13 --> SHIP
    API --> B124
    M610 --> B124
    WEB --> B124
    OPS --> B35
```

## 🔵 Main track

| Id | Status | Package | Depends on | Owner |
|---|---|---|---|---|
| **R1** | ✔️ | Adversarial review of the plan (requirements, ADRs, roadmap); fixes applied across `docs/` | — | Gemini Carbon, then Opus and Petri |
| **D1** | ⏳ | 🎨 Design direction: write `docs/DESIGN.md` (visual style, theme tokens, light and dark modes) | — | Petri and Opus (before M2) |
| **M0** | ⏳ | Repository bootstrap: git, GitHub, `AGENTS.md`, `CLAUDE.md`, Makefile, editor settings | — | Opus |
| **M1** | ⏳ | API skeleton: `uv` project, app factory, settings, SQLite engine and pragmas, Alembic, `/health`, Problem Details, ruff, mypy, pytest, `import-linter`, Dockerfile | M0 | Neon |
| **M2** | ⏳ | Web skeleton: Vite, React 19, strict TypeScript, React Compiler, Tailwind v4, shadcn theme from `docs/DESIGN.md`, TanStack Router and Query, ESLint with boundaries, Prettier, Vitest with MSW, Orval config | M0, D1 | Neon |
| **M3** | ⏳ | Contract and foundation: finalize `docs/API.md`, Pydantic schemas (including Problem Details for `422`), stubbed routes, SQLAlchemy models, initial migration, `core/security.py` (`current_principal`, `require_support`), exported `openapi.json`, generated client, web app shell (layout, router, providers, auth context) | M1, M2 | Opus designs, Neon implements |
| **M4** | ⏳ | Auth API: register, sign in, sign out, current user, Argon2id, JWT cookie (`COOKIE_SECURE`), `Origin` check, rate limits, demo sign-in | M3 | Neon |
| **M5** | ⏳ | Tickets API: create, list with multi-value filters, sort and keyset cursors, detail with history, transitions with version checks inside `BEGIN IMMEDIATE` | M3 | Neon |
| **M6** | ⏳ | Live updates: in-memory SSE broker (`GET /api/v1/events`) and frontend SSE invalidation hook in one package | M5, M9 | Neon |
| **M7** | ⏳ | Web auth screens: sign-in, registration, demo sign-in buttons, theme toggle | M3 | Neon |
| **M8** | ⏳ | Web ticket list and create form: filters and sort persisted in URL (no cursor in URL), "load more" pagination | M3 | Neon |
| **M9** | ⏳ | Web ticket detail: history timeline, status actions with optimistic updates and `409` conflict rollback | M8 | Neon |
| **M10** | ⏳ | Seed data: deterministic lived-in dataset loaded only on an empty database (details below) | M4, M5 | Neon |
| **M11** | ⏳ | Observability: OpenTelemetry traces for FastAPI and SQLAlchemy, JSON logs with trace ids, OTLP export when configured | M1 | Neon |
| **M12** | ⏳ | CI and delivery: API and web checks, contract drift check, Docker image to GHCR, GitHub Pages deploy | M1, M2 | Neon |
| **M13** | ⏳ | End-to-end tests with Playwright in CI against Docker Compose; promoted from bonus because it is the only layer joining the real SPA to the real API | M6, M7, M10 | Neon |
| **M14** | ⏳ | Deploy the API to the chosen host, with DNS and TLS | M12, M13, [ADR-0009](adrs/0009-hosting-and-delivery.md) | Neon and Petri |
| **M15** | ⏳ | Docs: final `README.md` (deliverable D-3) last, plus keeping `ARCHITECTURE`, `API`, `DATA`, `DESIGN`, `TESTING` and deployment docs current | Ongoing (finalized after M14) | Opus and Neon |
| **R2** | ⏳ | Adversarial code review, followed by final QA pass on the deployed application | M14, M15 | Reviewer model, then Opus and Petri |

> [!IMPORTANT]
> **Why seed data (M10) is mandatory.** Anyone opening the local or hosted demo should land in a lived-in portal, not an empty table. M10 seeds about 60 tickets spread over the last three weeks across every status, category and priority, with realistic titles and descriptions ("VPN drops every ten minutes", "Projector in meeting room 3B won't turn on", "November payslip shows the wrong overtime"), plausible status histories (claimed hours after creation, resolved days later, a few reopened), and six employees plus three support agents including the demo accounts. A fixed random seed keeps screenshots and tests reproducible, and the script runs only when the database is empty.

## 🟡 Bonus track

| Id | Status | Package | Depends on | Owner |
|---|---|---|---|---|
| **B1** | ⏳ | k6 load test in TypeScript against the list endpoints, with results recorded in `docs/PERFORMANCE.md` | M5, M10 | Neon |
| **B2** | ⏳ | Kanban board: drag and drop constrained by the workflow state machine, with paginated columns | M9 | Neon |
| **B3** | ⏳ | Terraform for the API host, built only if AWS Lightsail is chosen | [ADR-0009](adrs/0009-hosting-and-delivery.md) | Neon |
| **B4** | ⏳ | Schemathesis schema fuzzing across every endpoint from `api/openapi.json` ([docs](https://schemathesis.readthedocs.io)) | M4, M5 | Neon |
| **B5** | ⏳ | Grafana LGTM profile in Docker Compose to inspect OpenTelemetry traces locally | M11 | Neon |

## 🚀 Timeline

| When (BRT) | Milestone |
|---|---|
| **Saturday evening** | R1 (✔️), D1, then M0 through M3: skeletons and contract so downstream work runs in parallel |
| **Saturday night to Sunday morning** | M4, M5, M7, M8, M11 and M12 in parallel |
| **Sunday by 12:00** | API host decided; M9, M6, M10 and M13, followed by B1 through B5 as time allows |
| **Sunday afternoon** | M14 deploy, M15 final docs and `README.md`, R2 code review and QA |
| **Sunday night** | Submit |

## 📌 Open decisions

| Decision | Needed by | Where |
|---|---|---|
| **API host:** AWS Lightsail with Terraform (current lean), Fly.io or Northflank | Sunday 2026-12-20, 12:00 BRT | [ADR-0009](adrs/0009-hosting-and-delivery.md) |
| **Final subdomain names:** working names are `3m-test-website.petri.zip` and `3m-test-api.petri.zip` (`.zip` risk accepted unless a neutral domain is purchased) | M14 | [ADR-0009](adrs/0009-hosting-and-delivery.md) |
| **Design direction (D1):** visual style and light/dark tokens for `docs/DESIGN.md` | Before M2 | D1 |
| **Reviewer model for R2:** model chosen for the adversarial code review before release | Before R2 | R2 |

## 🔁 Later

Out of scope for this deadline. These items feed the README's "what we would improve with more time" section.

<details>
<summary>Deferred features and future improvements (12 items)</summary>

- **Session revocation.** Revocation list by `jti`, or short-lived access tokens with refresh tokens.
- **Resolution confirmation.** Let employees confirm or reject a resolution before the ticket closes.
- **Reassignment.** Reassigning or unassigning an active ticket between support agents.
- **Rich ticket discussion.** Comments and file attachments on tickets.
- **Business-hour SLAs.** SLA timers counting business hours in the responsible team's time zone, with regional hand-off.
- **Outbound notifications.** Email or chat alerts on status changes.
- **Full-text search.** Text search backed by SQLite FTS5.
- **Localization.** Portuguese and Spanish UI translations.
- **Assisted triage.** AI-suggested category and priority on new tickets, confirmed by a person.
- **Horizontal scale.** Move to Postgres and a second API instance following the exit path in [ADR-0002](adrs/0002-sqlite-single-instance.md).
- **Accessibility audit.** Full review against WCAG 2.2.
- **Off-site backups.** Automated off-site snapshots of the SQLite database file.

</details>

## 🔗 Related

- [Requirements](REQUIREMENTS.md) — scope and deliverables driving the main track.
- [Architecture](ARCHITECTURE.md) — system layout and quality gates enforced on every PR.
- [Data](DATA.md) — schema and seed dataset specification for M10.
- [Testing](TESTING.md) — test layers for M13, B1 and B4.
- [ADRs](adrs/README.md) — decisions governing each package.
