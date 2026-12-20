---
paths:
  - "web/src/features/*/components/*.tsx"
  - "web/src/shared/ui/*.tsx"
---

# Component

## Purpose

> Governs how feature components and shared UI primitives are structured, styled and wired across `web/src/`. Components stay focused on presentation and user interaction while pages own routing and server queries, so the same badge, table or form stays predictable and easy to test in isolation. Good components accept only the props they render, keep labels and status mappings in one domain map, use design tokens with square corners and maintain 44px touch targets on phones. This rule does not apply to route-level `*Page.tsx` files, which own route search params, navigation and data-fetching hooks.

## Rules

### ✅ Do

| Rule | Directive |
|------|-----------|
| **Accept only the props rendered** | Pass data and callbacks in (`tickets`, `loading`, `onChange`, `onSubmit`) instead of reading router search params or calling `useQuery` inside a feature component — keeping data fetching at the page boundary lets components be tested and reused without route coupling |
| **One component per file** | Define a single React component per `.tsx` file and move sub-components into sibling `PascalCase.tsx` files (enforced by `react/no-multi-comp` outside `src/api/` and `src/shared/ui/`) — multi-component files blur responsibility, grow hard to navigate and hide reusable building blocks |
| **Keep JSX loops to markup** | Let `.map()` return an element directly and move any decision inside it into helpers at the bottom of the file, such as `getActionLabel(action, pendingStatus)` and `getButtonVariant(action)` in `TransitionActions` — variables and nested ternaries inside a loop body hide the markup the loop renders |
| **Keep domain labels and tints in one map** | Look up status labels, priority labels and badge classes from `model/metadata.ts`, as `StatusBadge` and `PriorityBadge` do — duplicating `Record<TicketStatus, string>` across tables and filters lets copy and colours drift |
| **Validate forms with generated Zod schemas** | Wire `zodResolver(CreateTicketBody)` and character limits (`createTicketBodyTitleMax`, `createTicketBodyDescriptionMax`) from `@/api/zod/...` into React Hook Form — hand-written limits diverge from FastAPI's Pydantic constraints |
| **Render semantic HTML and accessible states** | Put a real `<Link>` in every linked table row, wrap timestamps in `<time dateTime={...}>`, announce errors with `role="alert"` and hide decorative skeleton grids with `aria-hidden="true"` inside a `role="status"` wrapper — screen readers and keyboard users lose navigation when clicks live only on `<tr>` or skeletons expose empty tables |
| **Adapt layout for phones** | Provide a stacked list (`md:hidden`) alongside desktop tables (`hidden md:block`), open mobile filters in a `Sheet` and keep mobile controls at least `min-h-11` — wide tables overflow phone screens and smaller controls are hard to tap |

### 🚫 Don't

| Rule | Directive |
|------|-----------|
| **No raw colours or rounded corners** | Don't use raw hex values, arbitrary rounded radii or drop shadows on cards — `docs/DESIGN.md` specifies square `--radius: 0px` geometry, 1px `--border` hairlines and semantic tokens except for the documented status and priority badge palette |
| **No `watch()` for reactive counters** | Don't call React Hook Form's `watch()` when `useWatch({ control, name })` works — `useWatch` stays compatible with React Compiler memoization and avoids re-rendering the entire form |
| **No swallowed API validation errors** | Don't ignore field errors in a `422` `ValidationProblemDetails` response — narrow `ApiError` through `describeTicketError`, map field errors onto `setError` and show the problem message in a `role="alert"` banner |
| **No business logic in `shared/ui/`** | Don't import `@/api/model` or feature metadata inside `src/shared/ui/` — shared primitives stay domain-free so every feature can compose them without boundary violations |

## Reference

| Element | Styling convention | Example |
|---|---|---|
| Status & priority badges | Square, 1px tinted border, mono 11px uppercase, plain-word label | `StatusBadge`, `PriorityBadge` |
| Form fields | `--input` border (`border-input`), mono uppercase `<Label>`, right-aligned counter | `TicketForm` |
| Data frames | `border border-border bg-card`, 44px rows (`h-11`), muted hover | `TicketTable` |
| Floating layers | Square popover/sheet with `shadow-md` or `shadow-lg` | `SelectContent`, `DropdownMenuContent` |

## Patterns

### ✅ Correct

```tsx
interface StatusBadgeProps {
  status: TicketStatus
  className?: string
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  return (
    <span
      data-slot="status-badge"
      className={cn(
        "inline-flex items-center rounded-none border px-1.5 py-1 font-mono text-[11px] leading-none font-medium tracking-wider whitespace-nowrap uppercase",
        statusBadgeClasses[status],
        className,
      )}
    >
      {statusLabels[status]}
    </span>
  )
}
```

### 🚫 Wrong

```tsx
export function StatusBadge({ status }: { status: string }) {
  const color = status === "OPEN" ? "bg-[#dbeafe] rounded-full" : "bg-gray-100 rounded-full"
  return <span className={color}>{status.replace("_", " ")}</span>
}
```

> Using `string` instead of `TicketStatus` hides enum renames from TypeScript, raw hex colours break dark mode contrast, `rounded-full` violates the square Lyra design system and string replacement leaks raw enum casing instead of plain-word labels.
