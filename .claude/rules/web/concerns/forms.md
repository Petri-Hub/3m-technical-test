---
paths:
  - "web/src/features/*/components/*Form.tsx"
  - "web/src/features/*/components/*Composer.tsx"
  - "web/src/features/*/pages/*.tsx"
---

# Forms

## Purpose

> Governs user input forms across `web/src/features/`. Validating every form with React Hook Form and the Orval-generated Zod schema keeps client-side limits aligned with FastAPI's Pydantic rules while leaving the API as the authority on every submission. Good forms disable native browser popups with `noValidate`, wire accessible labels and error descriptions to every field, show API Problem Details errors cleanly under the form, and disable submission while a request is in flight. This rule does not apply to URL filter bars backed by TanStack Router search params.

## Rules

### ✅ Do

| Rule | Directive |
|------|-----------|
| **Validate with generated Zod schemas** | Pass `zodResolver(SignInBody)` or `zodResolver(RegisterBody)` from `@/api/zod/...` into `useForm` — hand-written validation rules drift from backend length and format limits |
| **Read field limits from generated constants** | Build helper copy such as password bounds from generated constants (`registerBodyPasswordMin`, `registerBodyPasswordMax`) — hard-coded numbers go stale if the API policy changes |
| **Set `noValidate` on `<form>`** | Add `noValidate` to every React Hook Form `<form>` — native browser tooltips intercept invalid submissions before Zod runs and produce inconsistent, unstyled popups |
| **Connect labels, hints and errors accessibly** | Pair each `<Input>` with a `<Label htmlFor>` above it, set `aria-invalid={Boolean(errors.field)}` and link hints and error `<p>` ids through `aria-describedby` — screen readers and keyboard users rely on these bindings to understand what failed |
| **Surface API errors under the form** | Render Problem Details messages from `describeProblem(mutation.error)` in a `role="alert"` box below the submit button and map `422` field errors via `extractFieldErrors` — hiding server rejections such as `401` or `409` leaves users with a silent failure |
| **Reset mutation error state on resubmission** | Call `mutation.reset()` before `mutation.mutate(...)` and disable the submit button while `mutation.isPending` — clearing prior errors avoids stale alerts and disabling prevents double submits |
| **Wrap `handleSubmit` with `void`** | Invoke `onSubmit={(event) => { void form.handleSubmit(handler)(event) }}` — passing the async handler directly fails `@typescript-eslint/no-misused-promises` |

### 🚫 Don't

| Rule | Directive |
|------|-----------|
| **No hand-written duplicate Zod schemas for request bodies** | Don't redefine `SignIn` or `Registration` schemas inside a feature folder — Orval already generates them directly from `contract/openapi.json` |
| **No swallowing `422` validation details** | Don't discard `ValidationProblemDetails.errors` when a mutation fails — mapping server field errors back with `form.setError` highlights the exact field the API rejected |
| **No custom color classes on inputs or alerts** | Don't use raw palette colors for field borders or error states — use `border-input`, `border-destructive`, `text-destructive` and `src/shared/ui/` primitives so contrast holds in light and dark mode |

## Reference

| Need | Source |
|---|---|
| Form state and submission | `useForm` from `react-hook-form` |
| Schema resolver | `zodResolver` from `@hookform/resolvers/zod` |
| Contract Zod schemas and limits | `@/api/zod/auth/auth`, `@/api/zod/tickets/tickets` |
| Server Problem Details parsing | `describeProblem`, `extractFieldErrors` from `@/shared/lib/problem` |
| Square form primitives | `Input`, `Label`, `Button` from `@/shared/ui/` |

## Patterns

### ✅ Correct

```tsx
export function SignInForm({ redirectTarget }: SignInFormProps) {
  const completeAuthentication = useCompleteAuthentication(redirectTarget)
  const form = useForm<SignIn>({
    resolver: zodResolver(SignInBody),
    defaultValues: { email: "", password: "" },
  })

  const signInMutation = useSignIn({
    mutation: {
      onSuccess: async (user) => {
        await completeAuthentication(user)
      },
      onError: (error) => {
        applyServerFieldErrors(error, form.setError)
      },
    },
  })

  function handleSignIn(values: SignIn) {
    signInMutation.reset()
    signInMutation.mutate({ data: values })
  }

  return (
    <form
      noValidate
      onSubmit={(event) => {
        void form.handleSubmit(handleSignIn)(event)
      }}
      className="space-y-5"
    >
      ...
      <Button type="submit" disabled={signInMutation.isPending}>
        {signInMutation.isPending ? "Signing in..." : "Sign in →"}
      </Button>
      <AuthErrorAlert error={signInMutation.error} />
    </form>
  )
}
```

### 🚫 Wrong

```tsx
export function SignInForm() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (!email.includes("@") || password.length < 1) return
    await signIn({ email, password })
  }

  return <form onSubmit={onSubmit}>...</form>
}
```

> Hand-rolled `useState` checks drift from `SignInBody`, ignore `401` and `422` Problem Details responses so failures go unreported, omit `aria-invalid` and `aria-describedby` bindings, and allow duplicate submissions while the request is pending.
