# AGENTS.md

## 🎯 In short

> How coding agents, and the people working with them, change this repository. Read this file first, then the doc for the area you touch. The code should read like a book: domain names, small functions, almost no comments, and boundaries that tools enforce instead of reviewers.

## Before you start

| Read | When |
|---|---|
| [REQUIREMENTS.md](docs/REQUIREMENTS.md) | Always. It wins any disagreement about what must be built |
| [ARCHITECTURE.md](docs/ARCHITECTURE.md) | Always. The system, from users down to the API's insides |
| [ROADMAP.md](docs/ROADMAP.md) | To find your package, its track and what it depends on |
| [Decision records](docs/adrs/README.md) | Before touching an area a decision covers |
| [API.md](docs/API.md) · [DATA.md](docs/DATA.md) | Before changing endpoints, schemas or queries |
| [DESIGN.md](docs/DESIGN.md) | Before building or styling UI |
| [TESTING.md](docs/TESTING.md) | Before writing tests |
| [BLUEPRINT.md](docs/BLUEPRINT.md) | Before writing code: folder trees, patterns and principles |
| [RULES.md](docs/RULES.md) | Before writing or changing a rule in `.claude/rules/` |
| [WRITING.md](docs/WRITING.md) | Before editing any doc |
| [GLOSSARY.md](docs/GLOSSARY.md) | When naming anything in the domain |

## Repository layout

```text
api/        The FastAPI app and its tests
web/        The React app and its tests
contract/   The OpenAPI document both apps are built against
e2e/        Browser tests for the whole stack
infra/      Deploy config for the API host
docs/       Requirements, architecture, decisions and specs
```

## Commands

The root `Makefile` defines these targets. GitHub Actions runs `make check-api` and `make check-web` in parallel on every pull request and push to `main`, and runs `make e2e` on pull requests.

| Command | What it does |
|---|---|
| `make dev` | Runs the full stack in Docker Compose with demo mode and seed data: the web app on `localhost:5173`, the API on `localhost:8000` |
| `make check` | Runs every gate except the browser tests: format, lint, types, import boundaries, contract drift, unit and integration tests |
| `make test` | Runs the API and web tests only |
| `make openapi` | Exports `contract/openapi.json` and regenerates the web client |
| `make seed` | Loads the seed data into an empty database |
| `make e2e` | Starts Docker Compose on a fresh database volume, waits for API and web readiness, runs Playwright tests in `e2e/` and tears the stack down |

## Code style

These rules hold in both stacks.

- **Name things after the domain.** Use the words in the glossary (ticket, reporter, assignee, claim, transition) as whole words. A long, precise name beats a short name plus a comment.
- **Almost no comments.** Comment only a why the code cannot show, such as a workaround or a spec quirk. Never restate the code, never leave commented-out code.
- **Small functions, one level of abstraction each.** Return early instead of nesting. A function reads top to bottom like a paragraph.
- **Each step gets its own paragraph.** Separate the steps of a function with a blank line, and move a guard or a calculation that interrupts the story into a named helper.
- **Read from the top down.** Put a function above the functions it calls, so a file deepens step by step instead of starting from details.
- **Fan-outs call only named steps.** When a function runs several actions in a row, each one is a call to a function named after what it does, so the body reads as a list of steps at one level of detail. A call that already is a well-named function stays as it is.
- **DRY by knowledge, not by shape.** Extract when the same rule lives in two places, not when two lines happen to look alike.
- **No speculative design.** No interface without a second implementation, no option nobody asked for, no dead code. The decision records list what we left out on purpose.
- **The tools settle style.** Formatters and linters decide layout. Disable a rule inline only with the reason on the same line.

### Python (`api/`)

- **Python 3.14 with uv.** ruff formats and lints, mypy runs in strict mode, and every signature is typed.
- **Layers point one way.** Router → service → repository → models. Routers speak HTTP only, services hold the rules and own transactions, repositories hold the queries.
- **Features meet through services.** A feature may import another feature's models and service, never its repository or router. `core` imports no feature. import-linter fails the build otherwise.
- **The HTTP contract is separate from storage.** Pydantic schemas live apart from SQLAlchemy models, forbid extra fields, use enums for closed sets and cap every string.
- **Errors are raised, not returned.** Services raise domain exceptions, and one handler maps them to Problem Details.
- **Writes start with `BEGIN IMMEDIATE`.** Relationships use `lazy="raise"`, so every load is explicit. Datetimes are timezone-aware UTC.
- **Every route sets an `operation_id`.** The generated client names its hooks after it.

### TypeScript (`web/`)

- **Strict TypeScript.** No `any`, no non-null assertions, no type casts to silence the compiler.
- **Features stay apart.** Code lives in `features/<feature>`, `shared` or `app`. Features never import each other, and eslint-plugin-boundaries enforces it.
- **No loose files in a feature.** Each file sits in the feature's `pages/`, `components/`, `hooks/` or `model/` folder.
- **`src/api/` is generated.** Never edit it by hand. Server state flows only through the generated TanStack Query hooks: no `fetch` in components and no global store.
- **The URL holds filters, sort and page.** Use typed search params.
- **Forms use React Hook Form with the generated Zod schemas.** The API stays the authority on validation.
- **Style with the design tokens.** Use the Tailwind theme from DESIGN.md and the shadcn components in `shared/ui`, never raw colour values.
- **Let the React Compiler memoize.** No manual `useMemo` or `useCallback` without a measured reason. Render user text as text, never as HTML.

## Rules

Path-scoped coding rules live in `.claude/rules/api/`, `.claude/rules/web/` and `.claude/rules/e2e/`, written the way [RULES.md](docs/RULES.md) describes. Claude Code loads them by itself; any other agent reads the rules whose paths match the files it touches before writing code. Rules that a task triggers, rather than a file, get a row here as they are written.

## Changing the API contract

1. Change the Pydantic schema or route.
2. Run `make openapi`.
3. Commit `contract/openapi.json` and `web/src/api/` in the same commit as the change. CI fails when they drift.

## Tests

Every behavior change ships with tests at the cheapest layer that catches it. Integration tests use a real SQLite file, never mocks of our own code. Test names read as sentences about behavior. [TESTING.md](docs/TESTING.md) has the layers and conventions.

## Git and pull requests

- **One package, one branch, one pull request.** Name branches after the package, such as `m5/tickets-api`. Never commit to `main`.
- **Label every pull request `main track` or `bonus track`.** A pull request never mixes the two.
- **Conventional Commits.** Pick the type that matches the change, add a scope when it helps, and split commits that mix types.
- **Green before review.** `make check` passes before a pull request opens, and its description says what changed and why.

## Docs and decisions

- **Docs change with the behavior they describe,** in the same pull request.
- **Follow [WRITING.md](docs/WRITING.md).** Plain language, a short summary at the top, no internal ids in prose.
- **A new or changed architectural decision gets a decision record.** Copy the template in the [index](docs/adrs/README.md). A decision taken quickly gets a Revisit section that says when to look again.

## Security and privacy

- **No secrets in tracked files.** `.env.example` holds placeholders only. Demo mode signs in with one click, so no demo password exists anywhere.
- **No personal data** in code, docs, fixtures or commit messages. Seed data uses invented names.
- **Never weaken a security check to make a test pass.** That covers the Origin check, CORS, cookie flags, rate limits and role checks.

## Definition of done

- `make check` passes, and the new behavior has tests.
- A new kind of file comes with its rule, and a pattern found in review comes with a rule or a lint setting.
- Docs, decision records and this file still describe the code.
- The pull request has its track label and a description that explains what changed and why.
