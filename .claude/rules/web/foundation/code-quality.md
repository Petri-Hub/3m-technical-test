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
| **Use `useEffectEvent` for effect callbacks** | Wrap non-reactive callbacks read inside `useEffect` in `useEffectEvent`, as `useServerEvents` does — passing a changing callback in the dependency array tears down and reopens live connections on every render |
| **Style strictly with theme tokens** | Use semantic Tailwind classes (`bg-background`, `text-foreground`, `border-border`, `border-input`, `bg-brand`) and `src/shared/ui/` primitives — tokens guarantee light and dark mode contrast stays verified in `src/app/theme.css` |
| **Keep touch targets at least 44px on mobile** | Give mobile interactive controls `size-11` or `min-h-11` — smaller hit areas make primary actions hard to tap on phones |
| **Separate steps with blank lines** | Keep functions short, return early instead of nesting and break logical steps into paragraphs — flat control flow reads like prose and needs no explanatory comments |
| **Fan-outs call only named steps** | When a function or hook body runs several actions in a row, make each action a call to a function named after what it does, such as `resetApiMockHandlers()` — mixing raw library calls with named steps forces the reader to switch between levels of detail |

### 🚫 Don't

| Rule | Directive |
|------|-----------|
| **No `any`, casts or non-null assertions** | Don't use `any`, `as SomeType` casts or `!` to silence TypeScript — each escape hatch disables compiler guarantees and causes uncaught runtime failures |
| **No manual memoization** | Don't add `useMemo`, `useCallback` or `React.memo` without a measured bottleneck — Vite runs React Compiler (`babel-plugin-react-compiler`) to memoize components automatically |
| **No raw color values or rounded corners** | Don't write hex, RGB or raw Tailwind palette backgrounds on layout chrome, and don't add rounded corners to cards or buttons — Helpdesk uses `--radius: 0px` and tokenized surfaces from `docs/DESIGN.md` |
| **No helpers in config files** | Don't define functions, plugins or other logic inside `vite.config.ts` or any other config file; import them from their own module, as `plugins/content-security-policy.ts` does — a config file that also holds logic hides what it configures and grows code no test covers |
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
