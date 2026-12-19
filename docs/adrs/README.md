# Architecture decision records

One file per decision, numbered in order. When a decision changes, a new ADR supersedes the old one, and the old one stays with its status updated, so the reasoning behind every turn is kept. A choice a reader can see in the code and that has no real alternative doesn't need an ADR.

**Statuses:** Proposed (written, not yet agreed), Accepted, Superseded by ADR-NNNN. A decision taken quickly to keep moving says so in a **Revisit** line, so it gets a second look before release.

| ADR | Decision | Status |
|---|---|---|
| [0001](0001-backend-framework.md) | FastAPI, SQLAlchemy and Pydantic on Python 3.14 | Accepted |
| [0002](0002-sqlite-single-instance.md) | SQLite on a single instance | Accepted |
| [0003](0003-ticket-workflow-and-history.md) | Ticket workflow and an append-only history | Accepted |
| [0004](0004-concurrency-and-live-updates.md) | Optimistic concurrency and live updates over SSE | Accepted |
| [0005](0005-identifiers-and-pagination.md) | UUIDv7, ticket numbers and cursor pagination | Accepted |
| [0006](0006-authentication-and-abuse-protection.md) | Authentication, input handling and rate limiting | Accepted |
| [0007](0007-feature-sliced-architecture.md) | Feature-sliced code with enforced boundaries | Accepted |
| [0008](0008-frontend-stack-and-api-contract.md) | Frontend stack and a generated API client | Accepted |
| [0009](0009-hosting-and-delivery.md) | Hosting and delivery | Proposed |
| [0010](0010-what-we-left-out.md) | What we left out, and what would bring it back | Accepted |

## Template

```markdown
# ADR-NNNN: <decision as a short statement>

- Status: Proposed | Accepted | Superseded by ADR-NNNN
- Date: YYYY-MM-DD

## Context
The forces at play: requirements, constraints, what we know and what we assume.

## Decision
What we do, stated plainly.

## Consequences
What gets easier (+) and what gets harder or riskier (−).

## Alternatives
Each option we set aside, and why.

Revisit: (optional) what would make us look at this again.
```
