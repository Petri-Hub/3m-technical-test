# ADR-0010: What we left out, and what would bring it back

- Status: Accepted
- Date: 2026-12-19

## Context

The brief rewards engineering judgment, and knowing what not to build is part of it. Each item below was considered and set aside on purpose. Each says what would change our mind.

## Decision

| Left out | Why | What would bring it back |
|---|---|---|
| Elasticsearch or OpenSearch | No full-text search is required, and a search cluster would cost more to run than the whole app | Search over thousands of tickets. Even then, SQLite's FTS5 comes first |
| Postgres | See [ADR-0002](0002-sqlite-single-instance.md) | A second API instance |
| Redis, message queues | Nothing is asynchronous or shared between processes | A second instance, or background work such as email notifications |
| Kubernetes, microservices | One small service runs well as one container | Several teams deploying independently |
| Event sourcing | See [ADR-0003](0003-ticket-workflow-and-history.md) | Rebuilding past states or replaying events into new read models |
| Clean or hexagonal architecture | See [ADR-0007](0007-feature-sliced-architecture.md) | A second implementation behind an interface |
| WebSockets | See [ADR-0004](0004-concurrency-and-live-updates.md) | Clients that need to send a stream, such as chat on a ticket |
| JWT revocation, refresh tokens | See [ADR-0006](0006-authentication-and-abuse-protection.md) | Longer sessions, or a security requirement to sign users out remotely |
| Next.js, server rendering | Internal app, so no SEO, and the brief asks for React | Public pages that search engines must index |
| Storybook | One small app, with components covered by tests | A shared design system used by several apps |
| Sentry, error tracking SaaS | OpenTelemetry already captures errors as traces with context | A real production rollout with on-call |
| PostHog, product analytics | A prototype with no product questions to answer yet | Measuring adoption after rollout |
| Internationalization | Short on time, and the team works in English | A rollout to Portuguese- or Spanish-speaking users |
| Comments, attachments, SLAs, notifications | Not in the brief | Each is a natural next feature, listed under Later in [ROADMAP.md](../ROADMAP.md) |

## Consequences

- \+ Every moving part in the system answers a requirement in [REQUIREMENTS.md](../REQUIREMENTS.md) or an ADR.
- − Some reviewers may expect one of these. This table is the answer.
