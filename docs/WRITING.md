# Writing guide

## 🎯 In short

This guide defines how documentation in this repository is written, formatted and organized. Both human contributors and AI agents follow these rules so every document reads quickly, stays consistent and renders cleanly on GitHub. Structure comes first: short opening summaries, scannable lead-ins, small diagrams and grouped links.

## ✅ Core rules

- **Open with "🎯 In short".** Every document begins with its H1 title followed by a short `## 🎯 In short` paragraph of two to four plain sentences stating what the document covers and its main conclusions, before any table or list.
- **Lead with bold phrases.** Start list items and short paragraphs with a bold phrase that summarizes the rest of the point. Example: **One instance on purpose.** SQLite, the event broker and the rate limiter all assume one process.
- **Keep prose plain and direct.** Write natural English with short sentences and active voice. Put one idea in each paragraph. Skip marketing words, filler phrases and exclamation marks.
<<<<<<< HEAD
- **Say what things are, not their ids.** Prose names the thing ('the end-to-end tests', 'the hosting decision'), never a package, requirement or record id. Ids appear only in the roadmap tables and charts, the requirement tables, the ADR index and ADR titles. Links to decision records use the record's short name as text.
- **Group cross-references at the bottom.** Place links to other documents in a `## 🔗 Related` section at the end of the file instead of scattering them across sentences. Keep an inline link only when a sentence cannot stand without it.
- **AGENTS.md is the exception.** It is a terse operating manual: it keeps the opening summary but skips heading emojis.
=======
- **Say what things are, not their ids.** Prose names the thing ('the end-to-end tests', 'the hosting decision'), never a package, requirement or record id. Ids appear only in the roadmap tables and charts, the requirement tables, the ADR index and ADR titles. In prose, links to decision records use the record's short name as text; Related sections use file names.
- **Group cross-references at the bottom.** Place links to other documents in a `## 🔗 Related` section at the end of the file instead of scattering them across sentences. Keep an inline link only when a sentence cannot stand without it. Each entry starts with the file name as the link text, then what the reader finds there: `- [ARCHITECTURE.md](ARCHITECTURE.md) — System overview.` Capitalised docs come first, then decision records.
>>>>>>> docs/readable-docs
- **Use tech badges in the stack overview.** In `ARCHITECTURE.md`, show each stack technology as a shields.io badge with its simple-icons logo (for example, `![FastAPI](https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white)`), followed by one line stating its role here.

## 🎨 Formatting and visual signposts

### Emoji legend

Use emojis strictly as signposts, never as decoration. Put at most one emoji in a heading and pick only from the tables below.

**Section headings**

| Emoji | Meaning | Emoji | Meaning |
|---|---|---|---|
| 🎯 | In short | 🔒 | Security |
| 🧭 | Context | 🧪 | Testing |
| ✅ | Decision | 🚀 | Delivery |
| ⚖️ | Trade-offs and consequences | 🎨 | Design |
| 🔀 | Alternatives | 📌 | Assumptions |
| 🔗 | Related | 🗺️ | Roadmap |
| ⚠️ | Risk | 🧰 | Stack |
| 🔁 | Revisit | 🔄 | Flow |
| 🧱 | Architecture | 📁 | Repository layout |
| 🧩 | Components | ⚡ | Performance |
| 🗄️ | Data | 🌱 | Seed data |
| 🌐 | API | 📅 | Timeline |
| 🖼️ | Origin sketch | 🗓️ | Sessions |

**Statuses, tracks and progress**

| Category | Values |
|---|---|
| ADR status | `✅ Accepted` · `📝 Proposed` · `♻️ Superseded` |
| Delivery track | `🔵 Main` · `🟡 Bonus` |
| Table progress | `✔️` done · `⏳` pending |

### GitHub Flavored Markdown

- **Alerts for non-negotiable callouts.** Use `> [!NOTE]`, `> [!TIP]`, `> [!IMPORTANT]`, `> [!WARNING]` and `> [!CAUTION]` sparingly, at most two or three per document, for facts a reader must not miss.
- **Collapsible blocks for secondary detail.** Fold long reference tables, step-by-step walkthroughs and extended rationale inside `<details><summary>…</summary>…</details>` so the main read stays short. Leave a blank line after `</summary>` and before `</details>` so GitHub parses the Markdown inside.
- **Tables and task lists.** Use Markdown tables for comparisons and structured references, and task lists (`- [ ]`) for checklists.

### Mermaid diagrams

Use Mermaid where a visual explains structure or flow better than prose. Keep each diagram compact, around twelve nodes at most, and stick to standard Mermaid syntax that GitHub renders natively.

| Purpose | Diagram type |
|---|---|
| Architecture views (context, containers, components, deployment) | `flowchart` styled with C4 notation |
| System topology and package dependencies | `flowchart` |
| Multi-actor request flows and concurrency | `sequenceDiagram` |
| Ticket status lifecycle | `stateDiagram-v2` |
| Database entities and relationships | `erDiagram` |
| Schedules | `gantt` |

> [!TIP]
> Quote node labels that contain parentheses, slashes or punctuation so Mermaid parses them reliably on GitHub.

## 🧱 ADR layout

Every file in `docs/adrs/` follows the same section order so readers can scan decisions in seconds.

```markdown
# ADR-NNNN: <decision as a short statement>

**Status:** ✅ Accepted · **Date:** YYYY-MM-DD

## 🎯 In short

Two or three sentences stating the choice and why it matters.

## 🧭 Context

Forces at play: requirements, constraints and assumptions.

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

Optional: what event, metric or date triggers a second look.
```

## 🧪 Review checklist

Before committing a documentation change, verify each item.

- [ ] Opens with H1 and `## 🎯 In short` (two to four sentences before any list or table).
- [ ] Every heading emoji comes from the legend above, at most one per heading.
- [ ] Prose uses plain English, active voice and zero exclamation marks.
- [ ] Prose names things in plain language instead of package, requirement or ADR ids, and ADR links use the record's short name.
- [ ] Diagrams stay compact and use standard GitHub-supported Mermaid syntax.
- [ ] Secondary detail is folded with `<details>` where it helps the main read stay short.
- [ ] Cross-references are grouped under `## 🔗 Related` and every relative link resolves.
- [ ] No stale paths (`docs/adr/` instead of `docs/adrs/`) remain.

## 🔗 Related

- [adrs/README.md](adrs/README.md) — Decision register and copy-ready ADR template.
- [GLOSSARY.md](GLOSSARY.md) — Shared domain and technical vocabulary used across all docs.
- [ARCHITECTURE.md](ARCHITECTURE.md) — System overview applying these conventions.
