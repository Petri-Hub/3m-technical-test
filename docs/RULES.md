# Rules

## 🎯 In short

> How the coding rules in `.claude/rules/` are organized and written, adapted from the forge-mdcs skill in [Demiurge](https://github.com/Petri-Hub/demiurge). Rules are what make an agent write code that matches this codebase instead of generic best practice, so every rule has the same shape, loads only when it is relevant, and gives the reason behind each directive.

## 🧱 Layout

The repository holds two projects, so the rules are split by project, then by tier.

```text
.claude/rules/
├── api/
│   ├── foundation/      # architecture.md, nomenclature.md, code-quality.md
│   ├── concerns/        # cross-cutting: error-handling.md, security.md, testing.md, pagination.md
│   └── components/      # one rule per kind of file: router.md, service.md, repository.md, schema.md
└── web/
    ├── foundation/      # architecture.md, nomenclature.md, code-quality.md
    ├── concerns/        # server-state.md, forms.md, styling.md, testing.md
    └── components/      # page.md, component.md, hook.md
```

| Tier | Loads | Holds |
|---|---|---|
| **Foundation** | Whenever a file in its project is read | Layers and where files go, naming, universal conventions |
| **Concerns** | When a file the concern touches is read | Practices and patterns that cut across files |
| **Components** | When a file of that kind is read | How to write one kind of file |

- **Every rule carries `paths`.** A rule without `paths` loads in every session, so even foundation rules are scoped to their project, such as `api/**`. The folder organizes; only the glob decides when a rule loads.
- **Rules grow with the code.** Each package adds the rules for the kinds of file it creates, grounded in the code it ships. A rule that contradicts the code is a defect.

> [!IMPORTANT]
> **Only Claude Code loads these files by itself.** Any other agent reads the rules for the paths it touches before writing code, and every task brief names them.

## ✅ The rule template

Every rule file follows this shape, in this order.

````markdown
---
paths:
  - "api/src/helpdesk/features/*/service.py"
---

# Service

## Purpose

> One blockquoted paragraph, no code: what this rule governs, why the convention exists, what
> good looks like, and where the rule stops applying.

## Rules

### ✅ Do

| Rule | Directive |
|------|-----------|
| **Own the transaction** | Open every write with `write_transaction()` — a read-then-write outside it can lose a race to a concurrent claim |

### 🚫 Don't

| Rule | Directive |
|------|-----------|
| **No HTTP in services** | Don't raise `HTTPException` or read requests — services are called from tests and the seed script too, where no request exists |

## Reference

Tables for lookups and decision forks, when the rule has one.

## Patterns

### ✅ Correct

A realistic, import-free example from this codebase.

### 🚫 Wrong

The common mistake, then why it breaks:

> The symptom it causes and what that costs.
````

## 📌 Writing standards

1. **Every directive gives its reason,** after an em dash, naming what breaks: not "for safety", but "raw objects skip validation and let bad data reach the service".
2. **Directives are assertive.** Do rows state the action; Don't rows start with "Don't". No "consider" or "when appropriate".
3. **Examples are real code from this repository,** without import blocks unless the import is the lesson.
4. **One concern per file.** A router rule does not also cover services.
5. **No placeholders,** no "etc.", no empty sections.
6. **At most twelve Do and Don't rows in total;** a rule that needs more is two rules.
7. **The only emoji are ✅ and 🚫.**
8. **Rules cover code that agents write again.** Setup written once, such as the app factory or the migration environment, needs no rule.
9. **A reviewer understands every row.** Say the problem in plain words before naming the tool: "two agents claiming at once" comes before `SQLITE_BUSY_SNAPSHOT`.

## 🔁 From review to rule

1. **A one-off finding** is fixed in its pull request.
2. **A pattern** is fixed there too, and becomes a rule in the same pull request.
3. **A tool enforces it first** when it can, through a ruff or ESLint setting. Otherwise it goes into the matching rule as a Do or Don't row, with a 🚫 Wrong example when the mistake is easy to repeat.
4. **A rule that a task, not a file, triggers** also gets a row in the "Read when you are" table in AGENTS.md.

## 🔗 Related

- [AGENTS.md](../AGENTS.md) — The orientation file, with the rules agents read for each task.
- [BLUEPRINT.md](BLUEPRINT.md) — The patterns the first rules are written from.
- [WRITING.md](WRITING.md) — How docs, as opposed to rules, are written.
