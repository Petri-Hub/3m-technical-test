# Architecture decision records

## 🎯 In short

> This folder holds one numbered record per consequential architectural decision in Helpdesk. When a decision changes, a new ADR supersedes the old one while the original stays in place with its status updated so the full reasoning history remains readable. Routine choices that are obvious from code and have no meaningful alternative do not get an ADR.

## ✅ Decision index

Statuses: `✅ Accepted` (agreed and active) · `📝 Proposed` (written, pending final decision) · `♻️ Superseded` (replaced by a newer ADR). Decisions taken quickly to keep moving include a `🔁 Revisit` section naming the trigger or date for a second look.

| ADR | Decision | Status |
|---|---|---|
| [0001](0001-backend-framework.md) | FastAPI, SQLAlchemy and Pydantic on Python 3.14 | ✅ Accepted |
| [0002](0002-sqlite-single-instance.md) | SQLite on a single instance | ✅ Accepted |
| [0003](0003-ticket-workflow-and-history.md) | Ticket workflow and an append-only history | ✅ Accepted |
| [0004](0004-concurrency-and-live-updates.md) | Optimistic concurrency and live updates over SSE | ✅ Accepted |
| [0005](0005-identifiers-and-pagination.md) | Integer ids and page-number pagination | ✅ Accepted |
| [0006](0006-authentication-and-abuse-protection.md) | Authentication, input handling and rate limiting | ✅ Accepted |
| [0007](0007-feature-sliced-architecture.md) | Feature-sliced code with enforced boundaries | ✅ Accepted |
| [0008](0008-frontend-stack-and-api-contract.md) | Frontend stack and a generated API client | ✅ Accepted |
| [0009](0009-hosting-and-delivery.md) | Hosting and delivery | 📝 Proposed |
| [0010](0010-what-we-left-out.md) | What we left out, and what would bring it back | ✅ Accepted |
| [0011](0011-coding-agents-and-enforced-rules.md) | Coding agents follow written rules, and tools enforce the important ones | ✅ Accepted |

## 🧱 Template

```markdown
# ADR-NNNN: <decision as a short statement>

**Status:** 📝 Proposed | ✅ Accepted | ♻️ Superseded by ADR-NNNN · **Date:** YYYY-MM-DD

## 🎯 In short

> Two or three sentences stating the decision and why it matters.

## 🧭 Context

The forces at play: requirements, constraints, what we know and what we assume.

## ✅ Decision

What we do, stated plainly with bold lead-ins.

## ⚖️ Consequences

- ✅ What gets easier or safer.
- ⚠️ What gets harder, riskier or constrained.

## 🔀 Alternatives

| Option | Why not |
|---|---|
| Alternative A | Reason it was set aside |

## 🔗 Related

- [ARCHITECTURE.md](../ARCHITECTURE.md) — Why it connects.

## 🔁 Revisit

Optional: what metric, event or date makes us look at this again.
```

## 🔗 Related

- [WRITING.md](../WRITING.md) — Formatting rules, emoji legend and prose standards.
- [ARCHITECTURE.md](../ARCHITECTURE.md) — High-level system view summarizing these decisions.
- [ROADMAP.md](../ROADMAP.md) — Open decisions and delivery timeline.
