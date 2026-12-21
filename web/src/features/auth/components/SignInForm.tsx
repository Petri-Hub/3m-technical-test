import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { useSignIn } from "@/api/endpoints/auth/auth"
import type { SignIn } from "@/api/model"
import { SignInBody } from "@/api/zod/auth/auth"
import { extractFieldErrors } from "@/shared/lib/problem"
import { Button } from "@/shared/ui/button"
import { Input } from "@/shared/ui/input"
import { Label } from "@/shared/ui/label"
import { useCompleteAuthentication } from "../hooks/useCompleteAuthentication"
import { AuthErrorAlert } from "./AuthErrorAlert"

interface SignInFormProps {
  readonly redirectTarget: string | undefined
}

export function SignInForm({ redirectTarget }: SignInFormProps) {
  const completeAuthentication = useCompleteAuthentication(redirectTarget)
  const form = useForm<SignIn>({
    resolver: zodResolver(SignInBody),
    defaultValues: {
      email: "",
      password: "",
    },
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

  const { errors } = form.formState

  return (
    <form
      noValidate
      onSubmit={(event) => {
        void form.handleSubmit(handleSignIn)(event)
      }}
      className="space-y-5"
    >
      <div className="space-y-2">
        <Label htmlFor="sign-in-email">Email</Label>
        <Input
          id="sign-in-email"
          type="email"
          autoComplete="email"
          placeholder="you@company.example"
          aria-invalid={Boolean(errors.email)}
          aria-describedby={errors.email ? "sign-in-email-error" : undefined}
          {...form.register("email")}
        />
        {errors.email ? (
          <p id="sign-in-email-error" className="text-xs text-destructive">
            {errors.email.message}
          </p>
        ) : null}
      </div>

      <div className="space-y-2">
        <Label htmlFor="sign-in-password">Password</Label>
        <Input
          id="sign-in-password"
          type="password"
          autoComplete="current-password"
          placeholder="Your password"
          aria-invalid={Boolean(errors.password)}
          aria-describedby={
            errors.password ? "sign-in-password-error" : undefined
          }
          {...form.register("password")}
        />
        {errors.password ? (
          <p id="sign-in-password-error" className="text-xs text-destructive">
            {errors.password.message}
          </p>
        ) : null}
      </div>

      <Button
        type="submit"
        className="min-h-11 w-full sm:min-h-9"
        disabled={signInMutation.isPending}
      >
        {signInMutation.isPending ? "Signing in..." : "Sign in →"}
      </Button>

      <AuthErrorAlert error={signInMutation.error} />
    </form>
  )
}

function applyServerFieldErrors(
  error: unknown,
  setError: ReturnType<typeof useForm<SignIn>>["setError"],
) {
  for (const fieldError of extractFieldErrors(error)) {
    if (fieldError.field === "email" || fieldError.field === "password") {
      setError(fieldError.field, {
        type: "server",
        message: fieldError.message,
      })
    }
  }
}
