---
paths:
  - "web/src/features/*/pages/*.tsx"
  - "web/src/app/*Page.tsx"
---

# Page

## Purpose

> Governs route-level page components in `web/src/features/*/pages/` and fallback pages in `web/src/app/`. Pages connect the URL to feature components and hooks without owning layout chrome, form plumbing or raw API calls, so screens stay small enough to read in one glance and compose cleanly in `src/app/router.tsx`. Good pages read typed search params or path params via `getRouteApi`, delegate forms and panels to components in `../components/`, and render one clear top-level heading. This rule does not apply to reusable sub-components in `components/` or layout shells in `src/app/layout.tsx`.

## Rules

### ✅ Do

| Rule | Directive |
|------|-----------|
| **Read route state through `getRouteApi`** | Call `getRouteApi("/sign-in").useSearch()` or `.useParams()` to read URL state — untyped `window.location` parsing drifts from the router's validated schema and skips type checks |
| **Keep pages as thin compositions** | Delegate form state, mutations and visual framing to feature components in `../components/` — putting field markup and request wiring directly in a page turns screens into monoliths that are hard to reuse or test |
| **Preserve safe redirect links between auth screens** | Forward validated search parameters such as `redirect` on `<Link search={...}>` between `/sign-in` and `/register` — dropping the query parameter loses the page the user originally asked for |
| **Keep every page suffix as `Page`** | Name the file and exported component `<ScreenName>Page`, such as `EmployeeHomePage`, `SignInPage` or `RegisterPage` — the suffix marks route entry points cleanly in `src/app/router.tsx` |
| **Expose one `<h1>` per screen** | Render a single light-weight `<h1>` title describing the screen (via the shell or page header) — duplicate or missing top-level headings break screen-reader landmarks and accessibility tests |

### 🚫 Don't

| Rule | Directive |
|------|-----------|
| **No session guards inside pages** | Don't check authentication and redirect manually inside each page — `src/app/router.tsx` enforces session and guest guards centrally so new routes cannot accidentally skip protection |
| **No direct `fetch` or raw query keys in pages** | Don't issue network requests or hand-build query keys in page files — route server data through generated hooks in `@/api/endpoints/...` or feature hooks in `../hooks/` |
| **No cross-feature imports from pages** | Don't import another feature's components or hooks into a page — cross-feature imports fail `boundaries/dependencies` and couple unrelated screens |
| **No duplicate top-bar shell markup** | Don't render `AppLayout` or duplicate navigation headers inside protected pages — `RootLayout` wraps protected routes in `AppLayout` automatically |

## Reference

| Responsibility | Where it belongs | Example |
|---|---|---|
| Session, guest and role route guards | `src/app/layouts/` | `RequireSessionLayout`, `GuestOnlyLayout`, `HomeByRole` |
| URL search param schema | `src/features/<feature>/model/` | `authRedirectSearch` in `redirect.ts` |
| Reading typed search params | `src/features/<feature>/pages/` | `getRouteApi("/sign-in").useSearch()` |
| Forms, panels and interactive UI | `src/features/<feature>/components/` | `SignInForm`, `DemoSignIn`, `AuthShell` |

## Patterns

### ✅ Correct

```tsx
const signInRouteApi = getRouteApi("/sign-in")

export function SignInPage() {
  const search = signInRouteApi.useSearch()

  return (
    <AuthShell
      eyebrow="Account access"
      title="Sign in"
      description="Enter your email and password to open Helpdesk."
      footer={
        <p>
          Need an account?{" "}
          <Link to="/register" search={search.redirect ? { redirect: search.redirect } : {}}>
            Create an account
          </Link>
        </p>
      }
    >
      <SignInForm redirectTarget={search.redirect} />
      <DemoSignIn redirectTarget={search.redirect} />
    </AuthShell>
  )
}
```

### 🚫 Wrong

```tsx
export function SignInPage() {
  const { user } = useSession()
  const redirect = new URLSearchParams(window.location.search).get("redirect")

  if (user) {
    window.location.href = redirect ?? "/tickets"
    return null
  }

  return <form onSubmit={...}>...</form>
}
```

> Reading `window.location.search` directly bypasses TanStack Router's Zod search validation, assigning `window.location.href` allows open redirects to external origins while causing a full page reload, and repeating session guards inside pages leaves newly added routes unprotected by default.
