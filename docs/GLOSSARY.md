# Glossary

## 🎯 In short

> This glossary defines the domain and technical vocabulary used across the Helpdesk codebase and documentation. Where the assessment brief names a concept in Brazilian Portuguese, the original term appears alongside the English name and code identifier. Use these exact terms in API fields, UI copy, commit messages and future ADRs.

## 🧭 Domain terms

| Term | Meaning | Where it's decided |
|---|---|---|
| **Ticket (`#id`)** | A single support request submitted by a user, addressed everywhere by its sequential integer primary key (for example, `#1042`). Brief: *ticket*. | [REQUIREMENTS.md](REQUIREMENTS.md), [Ids and pagination](adrs/0005-identifiers-and-pagination.md) |
| **Reporter** | The authenticated user who created a ticket. Both employees and support agents can open tickets and become the reporter. | [Workflow and history](adrs/0003-ticket-workflow-and-history.md) |
| **Employee (`EMPLOYEE`)** | A company member who submits tickets and views only their own tickets. Brief: *Funcionários*. | [REQUIREMENTS.md](REQUIREMENTS.md), [Authentication and abuse protection](adrs/0006-authentication-and-abuse-protection.md) |
| **Support agent (`SUPPORT`)** | A support team member who views all tickets and performs status transitions. Brief: *Equipe de suporte*. | [REQUIREMENTS.md](REQUIREMENTS.md), [Workflow and history](adrs/0003-ticket-workflow-and-history.md) |
| **Assignee** | The support agent currently responsible for a ticket. Null until an agent claims the ticket, and kept unchanged if the ticket is reopened. | [Workflow and history](adrs/0003-ticket-workflow-and-history.md) |
| **Claim** | The `OPEN` → `IN_PROGRESS` transition performed by a support agent, which atomically sets that agent as the ticket's assignee. | [Workflow and history](adrs/0003-ticket-workflow-and-history.md), [Concurrency and live updates](adrs/0004-concurrency-and-live-updates.md) |
| **Status** | Current lifecycle stage of a ticket. Brief: *status*. | [REQUIREMENTS.md](REQUIREMENTS.md), [Workflow and history](adrs/0003-ticket-workflow-and-history.md) |
| **`OPEN`** | Newly created ticket waiting to be claimed by a support agent. Brief: *Aberto*. | [REQUIREMENTS.md](REQUIREMENTS.md), [Workflow and history](adrs/0003-ticket-workflow-and-history.md) |
| **`IN_PROGRESS`** | Ticket actively being worked on by its assignee. Brief: *Em andamento*. | [REQUIREMENTS.md](REQUIREMENTS.md), [Workflow and history](adrs/0003-ticket-workflow-and-history.md) |
| **`RESOLVED`** | Ticket whose issue the support team believes is fixed, pending closure or reopening. Brief: *Resolvido*. | [REQUIREMENTS.md](REQUIREMENTS.md), [Workflow and history](adrs/0003-ticket-workflow-and-history.md) |
| **`CLOSED`** | Terminal status. A closed ticket cannot transition again; recurring issues get a new ticket. Brief: *Fechado*. | [REQUIREMENTS.md](REQUIREMENTS.md), [Workflow and history](adrs/0003-ticket-workflow-and-history.md) |
| **Transition** | An allowed move from one status to another, validated against the workflow table and executed by a support agent. | [Workflow and history](adrs/0003-ticket-workflow-and-history.md) |
| **Edit** | An update by the reporter to an `OPEN` ticket's title, description, category or priority, guarded by its optimistic-lock `version` and recorded as an `EDITED` history event. | [Workflow and history](adrs/0003-ticket-workflow-and-history.md), [API.md](API.md) |
| **Reopen** | The `RESOLVED` → `IN_PROGRESS` transition used when a fix did not hold. Preserves the existing assignee. | [Workflow and history](adrs/0003-ticket-workflow-and-history.md) |
| **Workflow** | The fixed directed graph of allowed transitions (`OPEN → IN_PROGRESS → RESOLVED → CLOSED` plus `RESOLVED → IN_PROGRESS`) defined in one backend module. | [Workflow and history](adrs/0003-ticket-workflow-and-history.md) |
| **Category** | Fixed classification of a ticket: `IT` (*TI*), `FACILITIES` (*Instalações*), `HR` (*RH*) and `OTHER` (our addition). Brief: *categoria*. | [REQUIREMENTS.md](REQUIREMENTS.md) |
| **Priority** | Ordinal urgency level stored as integer rank and exposed by name: `LOW` (*Baixa*, 1), `MEDIUM` (*Média*, 2), `HIGH` (*Alta*, 3), `URGENT` (*Urgente*, 4). Brief: *prioridade*. | [REQUIREMENTS.md](REQUIREMENTS.md), [Ids and pagination](adrs/0005-identifiers-and-pagination.md) |
| **History / ticket event** | Append-only row in `ticket_events` (`CREATED`, `STATUS_CHANGED` or `EDITED`) recording previous status, new status, actor and UTC timestamp. Brief: *histórico de status*. | [Workflow and history](adrs/0003-ticket-workflow-and-history.md), [DATA.md](DATA.md) |
| **Time in status** | Duration a ticket spent in each status, computed from the timestamps of consecutive rows in `ticket_events`. | [Workflow and history](adrs/0003-ticket-workflow-and-history.md) |

## 🧱 Technical terms

| Term | Meaning | Where it's decided |
|---|---|---|
| **Version (optimistic lock)** | Integer counter on `tickets` starting at 1 and incremented on every write. Clients submit the version they saw so stale updates fail cleanly. | [Concurrency and live updates](adrs/0004-concurrency-and-live-updates.md), [DATA.md](DATA.md) |
| **Conflict (`409`)** | HTTP `409 Conflict` returned either when a transition is disallowed (`/problems/invalid-transition`) or when a write loses a version check (`/problems/version-conflict`, carrying the current ticket and who changed it). | [Concurrency and live updates](adrs/0004-concurrency-and-live-updates.md), [API.md](API.md) |
| **Page and page size** | Offset pagination parameters (`page`, minimum 1, default 1; `page_size`, default 25, 1–100). List responses return `items`, `total`, `page` and `page_size`, and the current page lives in the URL alongside filters and sort. | [Ids and pagination](adrs/0005-identifiers-and-pagination.md), [API.md](API.md) |
| **Live update (SSE)** | Server-Sent Events stream at `GET /api/v1/events` pushing lightweight `{ticket_id, version}` notifications after commit so clients invalidate queries and refetch. | [Concurrency and live updates](adrs/0004-concurrency-and-live-updates.md), [API.md](API.md) |
| **Principal** | Authenticated caller identity (`user_id` and `role`) decoded from the session JWT by `core/security.py` without hitting the database. | [Authentication and abuse protection](adrs/0006-authentication-and-abuse-protection.md), [Feature slices](adrs/0007-feature-sliced-architecture.md) |
| **Demo mode** | Configuration flag (`DEMO_MODE=true`) that enables one-click sign-in as a seeded demo employee or support agent. Off by default in code; on in local Compose, `.env.example` and the hosted demo. | [Authentication and abuse protection](adrs/0006-authentication-and-abuse-protection.md) |
| **Seed data** | Deterministic starter dataset (~60 tickets over three weeks, six employees, three support agents) generated from a fixed random seed and loaded only when the database is empty. | [DATA.md](DATA.md), [ROADMAP.md](ROADMAP.md) |
| **Problem Details** | RFC 9457 error response format (`application/problem+json`) with a stable `type` URI, HTTP `status`, `title` and `detail` for every API error. | [Authentication and abuse protection](adrs/0006-authentication-and-abuse-protection.md), [API.md](API.md) |
| **Contract (OpenAPI to Orval)** | FastAPI's exported OpenAPI 3.1 schema (`contract/openapi.json`) used by Orval to generate TypeScript types, TanStack Query hooks, Zod schemas and MSW handlers, with CI rejecting drift. | [Frontend and API contract](adrs/0008-frontend-stack-and-api-contract.md) |
| **Main track and bonus track** | Two isolated work streams in the roadmap: `🔵 Main` delivers required scope and production quality; `🟡 Bonus` adds optional extras only after their main-track dependencies merge. | [ROADMAP.md](ROADMAP.md) |
| **ADR** | Architecture Decision Record stored in `docs/adrs/` capturing one architectural choice, its context, trade-offs and rejected alternatives. | [ADRs index](adrs/README.md) |

## 🔗 Related

- [REQUIREMENTS.md](REQUIREMENTS.md) — Original functional scope and domain vocabulary from the brief.
- [DATA.md](DATA.md) — Physical tables, columns, indexes and seed dataset.
- [API.md](API.md) — REST endpoints, Problem Details types and SSE message format.
- [adrs/README.md](adrs/README.md) — Full list of architecture decisions.
