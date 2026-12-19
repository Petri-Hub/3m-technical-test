# ADR-0008: Frontend stack and a generated API client

**Status:** ✅ Accepted · **Date:** 2026-12-19

## 🎯 In short

> The frontend is a strict TypeScript React 19 SPA built with Vite, Tailwind CSS v4, shadcn/ui, TanStack Router and TanStack Query, with its entire HTTP client, Zod schemas and MSW test handlers generated from `api/openapi.json` by Orval. Filters and sort live in typed URL search parameters while pagination cursors stay in memory, and theme tokens come from `docs/DESIGN.md` written before the web skeleton is built.

## 🧭 Context

The brief requires a React frontend and a RESTful API we design, and highlights user experience. Helpdesk is an internal tool where SEO does not matter, while responsiveness and reliability do. Hand-written API clients silently drift from backend schemas, especially when multiple agents edit frontend and backend code in parallel.

## ✅ Decision

### Stack

- **React 19 and strict TypeScript.** Zero plain JavaScript source files.
- **Vite with React Compiler 1.0.** Fast builds, route-level code splitting and automatic memoization without hand-written `useMemo` boilerplate.
- **Tailwind CSS v4 and shadcn/ui.** Accessible UI primitives copied into `web/src/shared/ui/` and themed through CSS variables supporting light, dark and system modes. Theme tokens come from `docs/DESIGN.md`, written before the web skeleton is built.
- **TanStack Query v5 and TanStack Router.** TanStack Query owns all server state, optimistic status updates and caching. TanStack Router validates and persists **filters and sort** in typed URL search parameters so filtered views can be shared and back navigation works; the pagination **cursor does not live in the URL**.
- **React Hook Form with Zod.** Forms validate against Zod schemas generated from the API contract.

### Contract-first client pipeline

1. **Export OpenAPI.** FastAPI generates the OpenAPI 3.1 schema and a script commits it to `api/openapi.json`.
2. **Generate client artifacts.** Orval v8 reads `api/openapi.json` and emits TypeScript types, TanStack Query hooks, Zod schemas and MSW handlers into `web/src/api/`.
3. **Block drift in CI.** CI regenerates both artifacts and fails the build if the output differs from committed files.
4. **Readable hook names.** Every FastAPI route sets an explicit `operationId` so generated hooks read cleanly (for example, `useListTickets`).
5. **Hand-written SSE hook.** Because OpenAPI does not describe Server-Sent Events, one small hook connects to `/api/v1/events` and invalidates matching TanStack Query keys.

### Performance and testing

- **Lean bundles and optimistic UX.** Routes split into separate chunks, heavy dependencies are avoided, and status transitions render optimistically (see [Concurrency and live updates](0004-concurrency-and-live-updates.md)).
- **Contract-backed tests.** Vitest and Testing Library test components and hooks against MSW handlers generated from the same OpenAPI document.

## ⚖️ Consequences

- ✅ Breaking backend schema changes fail CI before anyone opens the browser.
- ✅ Client-side form validation mirrors server limits automatically while the API remains authoritative.
- ✅ Owned shadcn/ui components avoid third-party runtime CSS frameworks and simplify theming.
- ⚠️ Generated files appear in git diffs; they are marked as generated and excluded from manual lint rules.
- ⚠️ TanStack Router is less common than React Router, chosen specifically for first-class typed URL search parameters.

## 🔀 Alternatives

| Option | Why not |
|---|---|
| **Next.js** | Server rendering and SEO are unnecessary for an internal portal, the brief asks for React, and a static SPA deploys directly to GitHub Pages. |
| **React Router** | More widespread, but URL search parameters are untyped strings, and filter/sort state is this app's primary client state. |
| **Redux or Zustand** | Nearly all application state is server state, which TanStack Query already manages. |
| **Hand-written fetch client** | Less initial tooling, but TypeScript types silently drift out of sync with FastAPI. |
| **Storybook** | Unneeded overhead for one small app; see [What we left out](0010-what-we-left-out.md). |

## 🔗 Related

- [ARCHITECTURE.md](../ARCHITECTURE.md) — Container view showing the generated contract boundary.
- [DETAILS.md](../DETAILS.md#-quality-gates) — Frontend lint, type, boundary and contract drift gates.
- [API.md](../API.md) — OpenAPI contract and `422` Problem Details alignment.
- [TESTING.md](../TESTING.md) — Vitest, Testing Library and generated MSW conventions.
- [ROADMAP.md](../ROADMAP.md) — Design direction before the web skeleton and contract generation.
- [0005-identifiers-and-pagination.md](0005-identifiers-and-pagination.md) — Why cursors stay out of the URL.
