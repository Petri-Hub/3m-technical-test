---
paths:
  - "web/src/features/*/hooks/*.ts"
  - "web/src/shared/hooks/*.ts"
---

# Hook

## Purpose

> Governs custom React hooks in `web/src/features/*/hooks/` and `web/src/shared/hooks/`. Hooks encapsulate server-state coordination, browser APIs and domain workflows so components receive clean, typed state instead of repeating cache invalidation, error narrowing or lifecycle cleanup. Good hooks wrap generated Orval queries and mutations, update or clear TanStack Query caches using generated key factories, and return a focused object or callback. This rule does not apply to generated hooks inside `web/src/api/`.

## Rules

### ✅ Do

| Rule | Directive |
|------|-----------|
| **Build server hooks on generated Orval hooks** | Wrap `useGetCurrentUser`, `useSignOut` and other hooks from `@/api/endpoints/...` rather than calling `useQuery` with hand-written fetchers — generated hooks lock cache types and URLs to `contract/openapi.json` |
| **Use generated query-key factories for cache updates** | Pass `getGetCurrentUserQueryKey()` to `queryClient.setQueryData` or `invalidateQueries` — hand-written key arrays silently miss cache entries after contract regeneration |
| **Normalize expected domain states inside the hook** | Translate expected HTTP outcomes such as `401` on `/api/v1/auth/me` into a typed domain state (`user: null`, `error: null`) inside `useSession` — leaving every caller to inspect `ApiError.status` duplicates branching and invites missed cases |
| **Clear cached user data on sign-out** | Cancel in-flight queries and call `queryClient.clear()` when signing out before navigating to `/sign-in` — stale tickets or profiles from a previous user must never leak into the next session |
| **Wrap non-reactive effect callbacks in `useEffectEvent`** | Use `useEffectEvent` when a hook subscribes to browser streams or events inside `useEffect` — listing changing callbacks in the dependency array tears down and reopens connections on every render |
| **Keep shared hooks free of domain imports** | Place hooks in `src/shared/hooks/` only when they depend on `shared/` alone, as `useServerEvents` does — domain hooks belong in `src/features/<feature>/hooks/` and fail `boundaries/dependencies` in `shared/` |

### 🚫 Don't

| Rule | Directive |
|------|-----------|
| **No manual `useCallback` or `useMemo` wrappers** | Don't wrap returned functions or derived objects in `useCallback` or `useMemo` without a measured bottleneck — Vite's React Compiler memoizes hook outputs automatically |
| **No unchecked casts on query payloads** | Don't cast `query.data` or `error` with `as` or `!` — narrow with `instanceof ApiError` and runtime type guards so unexpected responses cannot crash callers |
| **No retry loops on auth probes** | Don't let session checks retry indefinitely on `401` or unreachable servers — pass `retry: false` on `useGetCurrentUser` so unauthenticated visitors reach `/sign-in` immediately |

## Reference

| Hook need | Location | Cache / side-effect rule |
|---|---|---|
| Read current session | `features/auth/hooks/useSession.ts` | Treat `401` as signed-out (`user: null`, `error: null`) |
| Complete sign-in or registration | `features/auth/hooks/useCompleteAuthentication.ts` | Write `UserProfile` into `getGetCurrentUserQueryKey()` then navigate to safe redirect |
| Sign out | `features/auth/hooks/useSignOutSession.ts` | Cancel queries, clear `QueryClient`, navigate to `/sign-in` |
| Browser stream lifecycle | `shared/hooks/useServerEvents.ts` | Close `EventSource` in cleanup, wrap handler in `useEffectEvent` |

## Patterns

### ✅ Correct

```ts
export function useSession(): Session {
  const query = useGetCurrentUser({
    query: {
      retry: false,
    },
  })

  if (query.isPending) {
    return { user: null, isPending: true, isAuthenticated: false, error: null }
  }

  if (isUnauthenticatedError(query.error)) {
    return { user: null, isPending: false, isAuthenticated: false, error: null }
  }

  const user = isUserProfile(query.data) ? query.data : null

  return {
    user,
    isPending: false,
    isAuthenticated: user !== null,
    error: query.error,
  }
}
```

### 🚫 Wrong

```ts
export function useSession() {
  const { data } = useQuery({
    queryKey: ["current-user"],
    queryFn: () => fetch("/api/v1/auth/me").then((r) => r.json()),
  })

  return { user: data as UserProfile | null }
}
```

> Using a hand-written query key misses cache writes keyed by `getGetCurrentUserQueryKey()`, raw `fetch` omits `credentials: "include"` and never throws on `401`, and casting the JSON body hides invalid responses until a component crashes.
