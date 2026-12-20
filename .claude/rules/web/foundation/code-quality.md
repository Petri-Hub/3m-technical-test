---
paths:
  - "web/**"
---

# Code Quality

## Purpose

> Governs TypeScript strictness, React 19 patterns, styling discipline and code clarity across `web/`. Strict types, automatic React Compiler memoization and design-token styling prevent silent runtime bugs and visual drift without manual boilerplate. Good code reads top to bottom in small functions with explicit narrowing, semantic Tailwind tokens and almost no comments. This rule does not apply to generated files in `web/src/api/`.

## Rules

### ✅ Do

| Rule | Directive |
|------|-----------|
| **Narrow unknown values explicitly** | Check types at runtime with `typeof`, `in` or `instanceof` before reading properties — narrowing satisfies strict TypeScript without hiding invalid runtime shapes |
| **Name compound checks as type guards** | Move a condition that narrows a type or joins several checks into a predicate named after what it asks, such as `isApiError(error)` or `isErrorWithMessage(error)`, and let `if (!isApiError(error)) return` read as a sentence — inline `instanceof` and `typeof` chains make the reader decode the check before learning what it means |
| **Use `useEffectEvent` for effect callbacks** | Wrap non-reactive callbacks read inside `useEffect` in `useEffectEvent`, as `useServerEvents` does — passing a changing callback in the dependency array tears down and reopens live connections on every render |
| **Style strictly with theme tokens** | Use semantic Tailwind classes (`bg-background`, `text-foreground`, `border-border`, `border-input`, `bg-brand`), `src/shared/ui/` primitives and square corners (`--radius: 0px`) instead of raw colors or rounded corners — tokens keep light and dark mode contrast verified in `src/app/theme.css` and match `docs/DESIGN.md` |
| **Keep touch targets at least 44px on mobile** | Give mobile interactive controls `size-11` or `min-h-11` — smaller hit areas make primary actions hard to tap on phones |
| **Separate steps with blank lines** | Keep functions short, return early instead of nesting and break logical steps into paragraphs — flat control flow reads like prose and needs no explanatory comments |
| **Name a hook's result after the hook** | Keep the object a hook returns whole and name it after the hook, such as `const session = useSession()`, `const theme = useTheme()`, `const search = route.useSearch()` or `const ticketQuery = useGetTicket(id)`, then read `session.isAuthenticated` — destructuring scatters loose names like `isPending` and `error` that no longer say which hook they came from. Tuples such as `useState` stay destructured |
| **Declare types at the top of the file** | Put a module's type aliases and interfaces right after its imports, before constants, schemas and functions, even when a type is inferred from a schema declared below — the reader learns the shapes before the code that builds them |
| **Order functions from the top down** | Place callers above the functions and components they use, so a file reads like a story that deepens step by step (Clean Code's stepdown rule) — a file ordered by dependency makes the reader start from details before knowing what they are for |
| **Fan-outs call only named steps** | When a function or hook body runs several actions in a row, make each action a call to a function named after what it does, such as `resetApiMockHandlers()`; a call that already is a well-named function, such as `cleanup()`, stays as it is, so don't wrap it — mixing raw library calls with named steps forces the reader to switch between levels of detail |

### 🚫 Don't

| Rule | Directive |
|------|-----------|
| **No `any`, casts or non-null assertions** | Don't use `any`, `as SomeType` casts or `!` to silence TypeScript — each escape hatch disables compiler guarantees and causes uncaught runtime failures |
| **No manual memoization** | Don't add `useMemo`, `useCallback` or `React.memo` without a measured bottleneck — Vite runs React Compiler (`babel-plugin-react-compiler`) to memoize components automatically |
| **No logic in config files** | Don't put plugins or multi-step logic inside `vite.config.ts` or any other config file; import them from their own module, as `plugins/content-security-policy.ts` does. One-line helpers that only name a value, such as `getApiUrl()` and `isDevServer()`, may sit at the bottom of the file — a config file that also holds logic hides what it configures and grows code no test covers |
| **No `dangerouslySetInnerHTML`** | Don't render user or API strings as HTML — injecting markup opens XSS vulnerabilities that the Content Security Policy is built to prevent |
| **No unreasoned lint disables** | Don't add `eslint-disable` comments without stating why on the same line — bare suppressions hide real defects from reviewers |

## Patterns

### ✅ Correct

```ts
function isClientError(error: unknown): boolean {
  if (typeof error !== "object" || error === null || !("status" in error)) {
    return false
  }

  const status = error.status

  return typeof status === "number" && status >= 400 && status < 500
}
```

### 🚫 Wrong

```ts
function isClientError(error: any): boolean {
  const status = (error as { status: number }).status!
  return status >= 400 && status < 500
}
```

> Casting `error` with `any` and `!` throws a `TypeError` whenever TanStack Query passes a `TypeError` or network failure that has no `status` property, bypassing retry logic and crashing error handling.
