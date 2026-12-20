---
paths:
  - "web/**"
---

# Nomenclature

## Purpose

> Governs file, symbol, route and token naming across `web/`. Consistent domain vocabulary lets readers jump between the API, the OpenAPI contract and the React UI without translating synonyms. Good names mirror `docs/GLOSSARY.md` (`ticket`, `reporter`, `assignee`, `claim`, `transition`) and match the file's role (`*Page`, `use*`, kebab-case UI primitives). This rule does not apply to identifiers emitted by Orval in `web/src/api/`, which follow FastAPI `operation_id` and schema names.

## Rules

### ✅ Do

| Rule | Directive |
|------|-----------|
| **Use glossary domain words** | Name types, components, hooks and props with exact glossary terms (`ticket`, `reporter`, `assignee`, `status`, `priority`) — invented synonyms like `issue` or `owner` force readers to map two vocabularies |
| **Match file casing to file role** | Use `PascalCase.tsx` for pages, components and app layouts, `camelCase.ts` for hooks and helpers, and `kebab-case.tsx` for shadcn primitives in `src/shared/ui/` — consistent casing makes imports predictable across the tree |
| **Suffix page components with `Page`** | Name route-level components after the screen they render, such as `TicketListPage` or `NotFoundPage` — the suffix distinguishes route entry points from reusable sub-components |
| **Prefix custom hooks with `use`** | Name every React hook `use<DomainAction>`, such as `useServerEvents` or `useTheme` — `eslint-plugin-react-hooks` relies on the `use` prefix to enforce the Rules of Hooks |
| **Write test names as behavior sentences** | Name `it(...)` blocks as plain sentences describing observable behavior, such as `"switches to dark mode from the theme toggle and remembers it"` — terse labels hide what regressed when a test fails |

### 🚫 Don't

| Rule | Directive |
|------|-----------|
| **No cryptic abbreviations** | Don't shorten domain or UI names to `tkt`, `prio`, `btn` or `cfg` — abbreviations save a few keystrokes while forcing every reader to decode them |
| **No generic bucket filenames** | Don't create catch-all files named `helpers.ts`, `misc.ts` or `common.tsx` — vague buckets attract unrelated code and erode single responsibility |
| **No raw color token names** | Don't name CSS custom properties or classes after hues like `--red-500` or `--grey-100` — semantic tokens (`--brand`, `--border`, `--input`, `--muted`) allow light and dark themes to swap values without editing components |

## Reference

| Kind | Location | Naming convention | Example |
|------|----------|-------------------|---------|
| Page | `src/features/<feature>/pages/` | `PascalCasePage.tsx` | `TicketListPage.tsx` |
| Feature component | `src/features/<feature>/components/` | `PascalCase.tsx` | `StatusBadge.tsx` |
| Shared UI primitive | `src/shared/ui/` | `kebab-case.tsx` | `dropdown-menu.tsx` |
| Hook | `src/shared/hooks/` or `features/<feature>/hooks/` | `useCamelCase.ts` | `useServerEvents.ts` |
| App module | `src/app/` | `lowercase.tsx` / `.ts` | `providers.tsx`, `router.tsx`, `navigation.ts` |
| App component or layout | `src/app/` or `src/app/layouts/` | `PascalCase.tsx` | `ThemeProvider.tsx`, `RootLayout.tsx` |
| Test file | Colocated `*.test.ts(x)` | Matches subject filename | `useServerEvents.test.ts` |

## Patterns

### ✅ Correct

```ts
export type ThemePreference = "light" | "dark" | "system"
export type ResolvedTheme = "light" | "dark"

export function useServerEvents(
  path: string,
  eventNames: readonly string[],
  onEvent: (data: string) => void,
) {
  ...
}
```

### 🚫 Wrong

```ts
export type ThemeMode = "l" | "d" | "s"

export function sseHelper(p: string, evs: string[], cb: (d: string) => void) {
  ...
}
```

> Dropping the `use` prefix stops `eslint-plugin-react-hooks` from validating hook calls inside the function, and opaque abbreviations hide the contract from every caller.
