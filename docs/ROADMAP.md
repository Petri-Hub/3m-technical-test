# Roadmap

## 🎯 In short

> This roadmap orders every work package from initial planning to final QA against the **Sunday 2026-12-20 end-of-day (BRT)** deadline. The initial adversarial plan review is complete and its design updates are already reflected across `docs/`. Work splits into two isolated tracks: a `🔵 Main` track delivering all required functionality and end-to-end verification, and a `🟡 Bonus` track for optional enhancements built only after their main-track dependencies merge.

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
| **M14** | ⏳ | Deploy the API to the chosen host, with DNS and TLS | M12, M13, [Hosting and delivery](adrs/0009-hosting-and-delivery.md) | Neon and Petri |
| **M15** | ⏳ | Docs: final `README.md` (the README deliverable) last, plus keeping `ARCHITECTURE`, `API`, `DATA`, `DESIGN`, `TESTING` and deployment docs current | Ongoing (finalized after M14) | Opus and Neon |
| **R2** | ⏳ | Adversarial code review, followed by final QA pass on the deployed application | M14, M15 | Reviewer model, then Opus and Petri |

> [!IMPORTANT]
> **Why seed data is mandatory.** Anyone opening the local or hosted demo should land in a lived-in portal, not an empty table. The seed script populates about 60 tickets spread over the last three weeks across every status, category and priority, with realistic titles and descriptions ("VPN drops every ten minutes", "Projector in meeting room 3B won't turn on", "November payslip shows the wrong overtime"), plausible status histories (claimed hours after creation, resolved days later, a few reopened), and six employees plus three support agents including the demo accounts. A fixed random seed keeps screenshots and tests reproducible, and the script runs only when the database is empty.

## 🟡 Bonus track

| Id | Status | Package | Depends on | Owner |
|---|---|---|---|---|
| **B1** | ⏳ | k6 load test in TypeScript against the list endpoints, with results recorded in `docs/PERFORMANCE.md` | M5, M10 | Neon |
| **B2** | ⏳ | Kanban board: drag and drop constrained by the workflow state machine, with paginated columns | M9 | Neon |
| **B3** | ⏳ | Terraform for the API host, built only if AWS Lightsail is chosen | [Hosting and delivery](adrs/0009-hosting-and-delivery.md) | Neon |
| **B4** | ⏳ | Schemathesis schema fuzzing across every endpoint from `api/openapi.json` ([docs](https://schemathesis.readthedocs.io)) | M4, M5 | Neon |
| **B5** | ⏳ | Grafana LGTM profile in Docker Compose to inspect OpenTelemetry traces locally | M11 | Neon |

## 📅 Timeline

Planned times in BRT; the gap is the night.

```mermaid
gantt
    title Planned schedule (BRT)
    dateFormat YYYY-MM-DD HH:mm
    axisFormat %a %H:%M
    todayMarker off

    section Planning
    Requirements, decisions, review   :done, plan, 2026-12-19 15:50, 2026-12-19 19:00
    Design direction (D1)             :d1, 2026-12-19 19:00, 45m

    section Main · Saturday
    Bootstrap (M0)                    :m0, 2026-12-19 19:00, 30m
    API skeleton (M1)                 :m1, after m0, 90m
    Web skeleton (M2)                 :m2, after d1, 90m
    Contract and app shell (M3)       :m3, after m1 m2, 2h
    Auth API (M4)                     :m4, after m3, 2h
    Tickets API (M5)                  :m5, after m3, 3h
    Web sign-in (M7)                  :m7, after m3, 2h
    Ticket list and form (M8)         :m8, after m3, 3h
    Observability (M11)               :m11, after m1, 90m
    CI and Pages (M12)                :m12, after m2, 2h

    section Main · Sunday
    Ticket detail (M9)                :m9, 2026-12-20 08:30, 2h
    Seed data (M10)                   :m10, 2026-12-20 08:30, 90m
    Live updates (M6)                 :m6, after m9, 2h
    API host decided                  :milestone, host, 2026-12-20 12:00, 0m
    End-to-end tests (M13)            :m13, after m6, 2h
    API deploy (M14)                  :m14, after m13, 2h
    Final docs and README (M15)       :m15, after m14, 2h
    Code review and QA (R2)           :r2, after m15, 3h
    Submit                            :milestone, submit, 2026-12-20 22:00, 0m

    section Bonus, as time allows
    k6 load test (B1)                 :b1, 2026-12-20 12:00, 90m
    Kanban board (B2)                 :b2, 2026-12-20 12:00, 4h
    Terraform, if Lightsail (B3)      :b3, 2026-12-20 13:00, 2h
    Schemathesis (B4)                 :b4, 2026-12-20 13:30, 1h
    Grafana LGTM (B5)                 :b5, 2026-12-20 14:30, 1h
```

## 📌 Open decisions

| Decision | Needed by | Where |
|---|---|---|
| **API host:** AWS Lightsail with Terraform (current lean), Fly.io or Northflank | Sunday 2026-12-20, 12:00 BRT | [Hosting and delivery](adrs/0009-hosting-and-delivery.md) |
| **Final subdomain names:** working names are `helpdesk-web.petri.zip` and `helpdesk-api.petri.zip` (`.zip` risk accepted unless a neutral domain is purchased) | Before API deploy | [Hosting and delivery](adrs/0009-hosting-and-delivery.md) |
| **Design direction:** visual style and light/dark tokens for `docs/DESIGN.md` | Before web skeleton | `docs/DESIGN.md` |
| **Reviewer model:** model chosen for the adversarial code review before release | Before code review and QA | Final QA |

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
- **Horizontal scale.** Move to Postgres and a second API instance following the exit path in [SQLite on one instance](adrs/0002-sqlite-single-instance.md).
- **Accessibility audit.** Full review against WCAG 2.2.
- **Off-site backups.** Automated off-site snapshots of the SQLite database file.

</details>

## 🔗 Related

- [REQUIREMENTS.md](REQUIREMENTS.md) — Scope and deliverables driving the main track.
- [ARCHITECTURE.md](ARCHITECTURE.md) — System layout and quality gates enforced on every PR.
- [DATA.md](DATA.md) — Schema and seed dataset specification.
- [TESTING.md](TESTING.md) — Test layers for end-to-end, load and schema-fuzzing checks.
- [adrs/README.md](adrs/README.md) — Decisions governing each package.
