---
paths:
  - "web/**"
---

# Architecture

## Purpose

> Governs how files are placed and how modules import one another inside `web/src/`. Helpdesk separates application wiring, feature slices, shared primitives and generated API code so features grow independently without circular dependencies or leaked internals. Good code keeps routing and providers in `app/`, isolates each domain slice under `features/<feature>/{pages,components,hooks,model}/`, shares generic primitives from `shared/` and treats `src/api/` as generated output. This rule does not apply to generated files under `web/src/api/`, which Orval owns and overwrites.

## Rules

### ✅ Do

| Rule | Directive |
|------|-----------|
| **Place feature code in slice folders** | Put every file inside a feature under `pages/`, `components/`, `hooks/` or `model/` — loose files fail `boundaries/no-unknown-files` and blur where responsibilities live |
| **Compose routes in `app/`** | Wire feature pages into `src/app/router.tsx`, route layouts, guards and shell chrome into `src/app/layouts/`, and global providers into `src/app/providers.tsx` — keeping composition in `app/` prevents features from coupling to the router shell |
| **Route server data through generated hooks** | Call TanStack Query hooks generated into `src/api/` rather than calling `fetch` directly — hand-written requests silently drift from `contract/openapi.json` |
| **Keep shared primitives domain-free** | Place reusable shadcn components in `src/shared/ui/`, generic hooks in `src/shared/hooks/` and helpers in `src/shared/lib/` — shared code stays usable by every feature without pulling in domain logic |
| **Read the API base URL from `shared/lib/api.ts`** | Import `apiUrl` from `@/shared/lib/api` whenever building an API or SSE URL — reading `import.meta.env.VITE_API_URL` directly duplicates trailing-slash normalization |

### 🚫 Don't

| Rule | Directive |
|------|-----------|
| **No cross-feature imports** | Don't import files from another folder under `src/features/` — cross-feature imports tangle domain slices and fail `boundaries/dependencies` |
| **No upward imports into `app/`** | Don't import from `src/app/` inside `features/` or `shared/` — upward imports create circular graphs and break feature isolation |
| **No edits to generated API code** | Don't hand-edit files in `src/api/` — the next `make openapi` run overwrites manual edits and causes contract drift in CI |
| **No global client state stores** | Don't introduce Redux or Zustand for server data or list filters — TanStack Query owns server state and TanStack Router URL search params own filters, sort and page |

## Reference

| Layer | Folder | Allowed internal imports |
|-------|--------|--------------------------|
| Entry | `src/main.tsx` | `app`, `shared` |
| App | `src/app/`, `src/app/layouts/` | `app`, `features`, `shared`, `api` |
| Feature | `src/features/<name>/{pages,components,hooks,model}/` | same feature, `shared`, `api` |
| Shared | `src/shared/{ui,hooks,lib}/` | `shared` |
| Generated API | `src/api/` | managed by Orval |

## Patterns

### ✅ Correct

```tsx
import { TicketListPage } from "@/features/tickets/pages/TicketListPage"
import { Button } from "@/shared/ui/button"
import { AppLayout } from "./layout"

const ticketsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/tickets",
  component: TicketListPage,
})
```

### 🚫 Wrong

```tsx
import { useTheme } from "@/app/ThemeProvider"
import { useSession } from "@/features/auth/hooks/useSession"

export function TicketListPage() {
  const { resolvedTheme } = useTheme()
  const session = useSession()
  return <div>{resolvedTheme}{session.user?.name}</div>
}
```

> Importing `app/` or a sibling feature inside `features/tickets/` violates `boundaries/dependencies` in ESLint and couples the ticket slice to unrelated modules that can no longer change independently.
