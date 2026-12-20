# Details

## 🎯 In short

> This document holds extended material moved out of the main documentation so each primary doc stays concise and scannable. Every section opens by naming the document it belongs to and serves as the single source of truth for that detail.

## 🔄 A ticket claim, step by step

Part of [ARCHITECTURE.md](ARCHITECTURE.md).

1. **Optimistic UI.** The agent clicks "Start work" on open ticket `#1042`. TanStack Query displays `IN_PROGRESS` immediately and sends `POST /api/v1/tickets/1042/transitions` with `{ "to_status": "IN_PROGRESS", "version": 1 }`.
2. **Auth and validation.** FastAPI checks the `Origin` header, decodes the httpOnly JWT cookie into a `Principal` without hitting the database, enforces the `SUPPORT` role and validates the body with `extra="forbid"`.
3. **Atomic write.** Inside a `BEGIN IMMEDIATE` transaction, the ticket service validates `OPEN → IN_PROGRESS` against the workflow table, runs a conditional `UPDATE ... WHERE id = 1042 AND version = 1` that assigns the agent and bumps `version` to `2`, and appends one `STATUS_CHANGED` row to `ticket_events`.
4. **Post-commit broadcast.** After SQLite commits, the service publishes `{ "ticket_id": 1042, "version": 2 }` to the in-memory SSE broker.
5. **Scoped refetch.** Every open `/api/v1/events` stream permitted to view ticket `#1042` receives the notification, invalidates its TanStack Query cache and refetches through the regular REST endpoints so authorization stays in one place.
6. **Conflict rollback.** If another agent committed first, step 3 updates zero rows. The API returns `409 Conflict` (`/problems/version-conflict`) with the current ticket and who changed it, and the SPA rolls back the optimistic UI and tells the agent.

## 🧪 Quality gates

Part of [ARCHITECTURE.md](ARCHITECTURE.md).

| Gate | API (`api/`) | Web (`web/`) |
|---|---|---|
| **Format** | `ruff format` | Prettier |
| **Lint** | `ruff` | ESLint (`typescript-eslint` strict, React hooks) |
| **Types** | `mypy --strict` | `tsc --noEmit` (strict) |
| **Boundaries** | `import-linter` | `eslint-plugin-boundaries` |
| **Tests** | `pytest` (unit + real SQLite integration) | Vitest, Testing Library, generated MSW |
| **Contract** | Exported `contract/openapi.json` matches app code | Orval output matches `contract/openapi.json` |
| **End to end** | Playwright against full Docker Compose stack (🔵 Main) | |

**Where each gate runs.** `make check` runs `make check-api` and `make check-web` locally, covering every gate except Playwright. On every pull request and push to `main`, `.github/workflows/ci.yml` runs two jobs in parallel: `api` runs `make check-api` (format, lint, strict types, import boundaries, OpenAPI contract drift and `pytest --cov`), and `web` runs `make check-web` (format, lint, strict types, module boundaries and Vitest). Playwright end-to-end tests will join CI once the browser test suite lands.

## 🗺️ How the work is organized

Part of [ROADMAP.md](ROADMAP.md).

- **Two tracks that never mix.** `🔵 Main` delivers everything the brief asks for plus the engineering rigor that makes it production-grade. `🟡 Bonus` holds extras that begin only after the main-track package they depend on is merged.
- **One package, one agent, one PR.** Each package runs on its own branch (for example `m5/tickets-api` or `b1/kanban-board`) and merges through a pull request labeled `main track` or `bonus track`.
- **Clear roles.** Opus (the orchestrating agent) designs, writes contracts and reviews diffs. Gemini Neon implements packages in isolated worktrees. Gemini Hydrogen runs checks and first-pass reviews. Petri reviews and approves every PR and makes all open decisions.
- **Definition of done.** `make check` passes, new behavior has tests, docs and `AGENTS.md` stay current, and the PR description explains what changed and why. Any changed architectural decision gets a new ADR.

## 🧭 How the brief was checked

Part of [REQUIREMENTS.md](REQUIREMENTS.md).

**Source verification.** Requirements were distilled from "Avaliação Técnica — Desenvolvedor Full-Stack", a two-page brief in Brazilian Portuguese received on 2026-12-19. The PDF is not kept in this repository. Its extracted text was compared against the rendered pages and its metadata, scripts, annotations and embedded files were inspected: it holds no hidden or off-page content, so everything in [REQUIREMENTS.md](REQUIREMENTS.md) comes from the visible text.

## 🔒 Post-quantum posture

Part of [Authentication and abuse protection](adrs/0006-authentication-and-abuse-protection.md).

**Post-quantum posture.** Argon2id and `HS256` are symmetric constructions that quantum algorithms weaken only by a square root (Grover). The exposed parts would be RSA or elliptic-curve signatures, which we do not use, and TLS, which browsers already protect with hybrid post-quantum key exchange.

## 🔗 Related

- [ARCHITECTURE.md](ARCHITECTURE.md) — High-level C4 views, request flow diagram and deployment topology.
- [REQUIREMENTS.md](REQUIREMENTS.md) — Functional scope, brief vocabulary and engineering assumptions.
- [ROADMAP.md](ROADMAP.md) — Delivery packages, dependency map, schedule and open decisions.
- [0006-authentication-and-abuse-protection.md](adrs/0006-authentication-and-abuse-protection.md) — Account model, cookie sessions, CSRF checks and rate limits.
