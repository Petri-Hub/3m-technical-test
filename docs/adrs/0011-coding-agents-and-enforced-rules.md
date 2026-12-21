# ADR-0011: Coding agents follow written rules, and tools enforce the important ones

**Status:** ✅ Accepted · **Date:** 2026-12-20

## 🎯 In short

> Most of Helpdesk's code was written by coding agents that all work from the same guidance: `AGENTS.md` at the root and 27 path-scoped rule files in `.claude/rules/`. The rules that matter most are also enforced by tools, so breaking one fails `make check` no matter who or what wrote the code.

## 🧭 Context

- **Agents start cold.** Several agents worked on the codebase in parallel, and each one starts a task with no memory of earlier choices.
- **Habits differ.** Without project guidance, each agent falls back on its own file layout, error shape, naming and test style, and a reviewer has to catch every difference by hand.
- **Prose is followed most of the time, not every time.** A rule that exists only as text still slips now and then.

## ✅ Decision

- **One entry point.** `AGENTS.md` says what to read first, which commands to run, how the code should read and when a change is done.
- **Rules scoped by path.** Each file in `.claude/rules/` covers one kind of file or one concern, such as routers, services, pages, forms or optimistic updates. It loads only when an agent touches matching paths, so an agent reads what applies and nothing else. [RULES.md](../RULES.md) says how to write one.
- **Tools enforce what matters most.** `import-linter` and `eslint-plugin-boundaries` hold the feature boundaries, `react/no-multi-comp` allows one component per file, the contract drift check keeps the API and the web client in step, and strict mypy, TypeScript, ruff and Prettier settle types and style.
- **Review feeds the rules.** A pattern found in review becomes a rule or a lint setting in the same change, as the definition of done in `AGENTS.md` requires.

## ⚖️ Consequences

- ✅ Code from different agents and sessions follows one architecture and one style.
- ✅ Crossing a boundary fails CI instead of waiting for a reviewer to notice.
- ⚠️ About 2,200 lines of rules have to change along with the code, and a stale rule teaches agents the old way.
- ⚠️ Prose rules still slip, so the code meets them most of the time rather than always, and a human review pass stays necessary.

## 🔀 Alternatives

| Option | Why not |
|---|---|
| **No project rules** | Each agent follows its own habits, the codebase drifts, and every difference has to be caught in review. |
| **One long instructions file** | Every agent reads everything on every task, and the parts that apply get lost in the rest. |
| **Lint rules only** | Tools can't express naming, top-down order or when a step deserves its own function. |

## 🔗 Related

- [AGENTS.md](../../AGENTS.md) — The entry point every agent reads first.
- [RULES.md](../RULES.md) — How a rule file is written and scoped.
- [0007-feature-sliced-architecture.md](0007-feature-sliced-architecture.md) — The boundaries the linters enforce.
