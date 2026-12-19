# ADR-0008: Frontend stack and a generated API client

- Status: Accepted
- Date: 2026-12-19

## Context

The brief requires React (TR-1) and a RESTful API we design (TR-3), and it values user experience. The app is internal, so search engines don't matter, but load time and responsiveness do. Hand-written API clients drift from the backend, and agents make that drift worse.

## Decision

**Stack**

- React 19 with TypeScript in strict mode. No JavaScript source files.
- Vite as the build tool, with React Compiler 1.0 so memoization isn't written by hand.
- Tailwind CSS v4 and shadcn/ui components, copied into `shared/ui` and themed with CSS variables. Light, dark and system themes, defined in `docs/DESIGN.md`.
- TanStack Query v5 for server state and TanStack Router for typed routes. Filters, sort and cursor live in typed, validated URL search parameters, so a filtered view can be shared and the back button works.
- React Hook Form with Zod for forms.

**Contract-first client**

1. FastAPI generates the OpenAPI 3.1 document, and a script exports it to `api/openapi.json`, which is committed.
2. Orval v8 reads that file and generates the TanStack Query hooks, the TypeScript types, Zod schemas and MSW mocks into `web/src/api/`.
3. CI regenerates both and fails when the result differs from what is committed, so contract drift breaks the build.
4. Every route sets an explicit `operationId`, so the generated hook names read well, for example `useListTickets`.
5. The SSE stream isn't described by OpenAPI. A small hand-written hook turns its events into query invalidations.

**Performance**

- Routes are split into separate chunks, and no heavy dependencies are added.
- Status changes are optimistic ([ADR-0004](0004-concurrency-and-live-updates.md)).
- An initial-bundle budget gets checked once the main screens exist.

**Tests**: Vitest with Testing Library, and MSW handlers generated from the same contract.

## Consequences

- \+ A backend change that breaks the frontend fails CI before anyone runs the app.
- \+ Client-side validation mirrors the server's limits, and the server stays the authority.
- \+ shadcn components are our own code: no runtime UI library, and nothing to fight when restyling.
- − Generated code sits in the repo and in diffs. It's marked as generated and skipped by lint.
- − TanStack Router is less widespread than React Router. Its typed search parameters are the reason it was chosen.

## Alternatives

- **Next.js:** server rendering and SEO aren't needed, and the brief asks for React. A static SPA also deploys to GitHub Pages.
- **React Router:** more common, but URL search parameters are untyped strings, and filters are this app's main state.
- **Redux or Zustand:** almost all state here is server state, which TanStack Query already owns.
- **A hand-written fetch client:** less tooling, but types drift silently from the API.
- **Storybook:** see [ADR-0010](0010-what-we-left-out.md).
