---
paths:
  - "web/src/features/*/model/search.ts"
  - "web/src/features/*/pages/*.tsx"
  - "web/src/app/router.tsx"
---

# URL State

## Purpose

> Governs how list filters, sort order and pagination are validated, persisted in the URL and passed to API hooks across `web/src/`. Keeping view state in TanStack Router search params makes filtered queues shareable, preserves state across browser reloads and keeps back-button history accurate without a client store. Good URL state defines one Zod schema per route in `model/search.ts`, wires it to `validateSearch` with `stripSearchParams` in `router.tsx`, resets `page` to `1` on filter or sort changes and reads search state through `getRouteApi` in the page. This rule does not apply to ephemeral UI state such as open dropdowns, mobile sheets or unsaved form inputs.

## Rules

### ✅ Do

| Rule | Directive |
|------|-----------|
| **Validate search params with Zod on the route** | Define a single schema in `features/<feature>/model/search.ts` built from `@/api/model` enums and `@/api/zod/...` bounds, and attach it to `validateSearch` in `src/app/router.tsx` — unvalidated query strings let malformed values reach API hooks and crash pagination |
| **Keep schema inputs optional with safe fallbacks** | Make every search field `.optional().catch(undefined)` with a default transform — required schema inputs break parameterless `<Link to="/tickets">` navigation, and `.catch` recovers cleanly when a user hand-edits an invalid query value |
| **Normalize single and array filter values** | Accept both a single enum string (`?status=OPEN`) and an array (`?status=OPEN&status=IN_PROGRESS`) and deduplicate them in `search.ts` — browsers and hand-typed links frequently pass a single string where the API expects an array |
| **Strip default values from the URL** | Register `stripSearchParams(ticketListSearchDefaults)` in the route's `search.middlewares` — omitting defaults keeps `/tickets` clean while preserving every non-default filter, sort and page across reloads |
| **Read route state via `getRouteApi`** | Use `const ticketListRoute = getRouteApi("/tickets")` with `ticketListRoute.useSearch()` and `ticketListRoute.useNavigate()` in the page — `getRouteApi` gives strict search types without importing `router.tsx` upward from `app/` |
| **Reset `page` to `1` when filters or sort change** | Set `page: 1` whenever `status`, `category`, `priority`, `sort` or `order` changes — staying on page 3 after narrowing filters leaves the user staring at an empty page past the end of results |

### 🚫 Don't

| Rule | Directive |
|------|-----------|
| **No `useState` mirror of URL filters** | Don't copy `status`, `category`, `priority`, `sort`, `order` or `page` into React `useState` — mirrored state desynchronizes on browser back/forward navigation and is lost on reload |
| **No empty filter arrays sent to the API** | Don't pass empty arrays raw if a helper can normalize them; convert route search state through `toListTicketsParams(search)` so unset filters become `undefined` — consistent query keys prevent duplicate cache entries |
| **No upward import of `router.tsx`** | Don't import `ticketsRoute` from `@/app/router` inside `src/features/tickets/` — upward imports fail `boundaries/dependencies` in ESLint; use `getRouteApi("/tickets")` instead |

## Reference

| Parameter | Type | Default | Source of bounds |
|---|---|---|---|
| `status` | `TicketStatus[]` | `[]` | `TicketStatus` in `@/api/model` |
| `category` | `Category[]` | `[]` | `Category` in `@/api/model` |
| `priority` | `Priority[]` | `[]` | `Priority` in `@/api/model` |
| `sort` | `TicketSort` | `"created"` | `TicketSort` in `@/api/model` |
| `order` | `SortOrder` | `"desc"` | `SortOrder` in `@/api/model` |
| `page` | `number` | `1` | `listTicketsQueryPageMin` in `@/api/zod/tickets/tickets` |
| `page_size` | `number` | `25` | `listTicketsQueryPageSizeMin` / `Max` in `@/api/zod/tickets/tickets` |

## Patterns

### ✅ Correct

```tsx
const ticketListRoute = getRouteApi("/tickets")

export function TicketListPage() {
  const search = ticketListRoute.useSearch()
  const navigate = ticketListRoute.useNavigate()
  const { data, isPending } = useListTickets(toListTicketsParams(search))

  function updateSearch(next: TicketListSearch) {
    void navigate({ search: next })
  }

  function changePage(page: number) {
    void navigate({ search: (previous) => ({ ...previous, page }) })
  }
  ...
}
```

### 🚫 Wrong

```tsx
export function TicketListPage() {
  const [status, setStatus] = useState<TicketStatus[]>([])
  const [page, setPage] = useState(1)
  const { data } = useListTickets({ status, page })

  return <TicketFilters status={status} onStatusChange={setStatus} />
}
```

> Storing filters and pagination in local `useState` wipes out the agent's queue view on reload, breaks shared links, ignores browser back/forward navigation and leaves `page` stuck past the end when a filter narrows the result set.
