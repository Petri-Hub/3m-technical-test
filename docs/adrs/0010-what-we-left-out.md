# ADR-0010: What we left out, and what would bring it back

**Status:** ✅ Accepted · **Date:** 2026-12-19

## 🎯 In short

> Every moving part in Helpdesk maps directly to a requirement or an accepted ADR. This record lists the infrastructure, architectural patterns and product features we intentionally excluded, along with the concrete trigger that would justify introducing each one later.

## 🧭 Context

Strong engineering judgment includes knowing what not to build. Under a weekend deadline for a small internal support portal, speculative infrastructure adds failure modes, operational burden and cognitive noise without solving a real problem. Recording each deliberate omission explains why the stack stays lean.

## ✅ Decision

We intentionally omit every item below until its listed trigger arrives.

| Left out | Why | What would bring it back |
|---|---|---|
| **Elasticsearch or OpenSearch** | No full-text search is required, and a search cluster would cost more to run than the entire app. | Full-text search over thousands of tickets — and SQLite FTS5 still comes first. |
| **Postgres** | Unneeded server while one instance handles the load (see [SQLite on one instance](0002-sqlite-single-instance.md)). | Requiring a second API instance. |
| **Redis and message queues** | Nothing is asynchronous or shared across processes. | A second API instance or background jobs such as outbound email notifications. |
| **Kubernetes and microservices** | One focused service runs cleanly in a single container. | Multiple teams deploying independent services. |
| **Event sourcing** | Append-only `ticket_events` already delivers history and auditability without replay machinery (see [Workflow and history](0003-ticket-workflow-and-history.md)). | Need to rebuild historical states or project events into new read models. |
| **Clean or hexagonal architecture** | One database and one HTTP interface leave nothing to swap behind ports (see [Feature slices](0007-feature-sliced-architecture.md)). | A second concrete implementation behind an interface. |
| **WebSockets** | Updates flow one way from server to client (see [Concurrency and live updates](0004-concurrency-and-live-updates.md)). | Bidirectional client streams such as live chat on a ticket. |
| **JWT revocation and refresh tokens** | Short 8-hour `HttpOnly` cookies suffice for an internal prototype (see [Authentication and abuse protection](0006-authentication-and-abuse-protection.md)). | Longer session lifetimes or a security requirement to sign users out remotely. |
| **Next.js and server rendering** | Internal tool with no SEO requirement, and the brief asks for React (see [Frontend and API contract](0008-frontend-stack-and-api-contract.md)). | Public pages that search engines must index. |
| **Storybook** | One small app whose components are verified by Vitest and Testing Library. | A shared design system consumed across multiple apps. |
| **Sentry (error-tracking SaaS)** | OpenTelemetry already records errors with trace context. | Production rollout with on-call alerting. |
| **PostHog (product analytics)** | Prototype with no product adoption questions yet. | Measuring feature adoption after launch. |
| **Internationalization (i18n)** | Tight timeline and English working UI. | Rollout to Portuguese- or Spanish-speaking teams. |
| **Comments, attachments, SLAs, notifications** | Absent from the brief. | Natural next features tracked in the Later section of [ROADMAP.md](../ROADMAP.md). |

## ⚖️ Consequences

- ✅ Every dependency and service in the architecture answers a concrete requirement in [REQUIREMENTS.md](../REQUIREMENTS.md) or an ADR.
- ✅ Clear exit criteria prevent both premature complexity now and architectural dead ends later.
- ⚠️ A reviewer expecting enterprise components (such as Postgres, Redis or OIDC) might question their absence; this record provides the rationale up front.

## 🔀 Alternatives

| Option | Why not |
|---|---|
| **Add popular infrastructure speculatively** | Inflates setup time, hosting cost and failure surface without improving the product under the actual workload. |
| **Omit these items without documenting them** | Leaves readers guessing whether an omission was deliberate engineering judgment or an oversight. |

## 🔗 Related

- [REQUIREMENTS.md](../REQUIREMENTS.md) — Scope boundaries and explicit assumptions.
- [ROADMAP.md](../ROADMAP.md) — Later list capturing deferred product and platform work.
- [README.md](README.md) — Full list of positive architectural choices.
