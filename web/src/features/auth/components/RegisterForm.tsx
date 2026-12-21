import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { useRegister } from "@/api/endpoints/auth/auth"
import type { Registration } from "@/api/model"
import {
  RegisterBody,
  registerBodyPasswordMax,
  registerBodyPasswordMin,
} from "@/api/zod/auth/auth"
import { extractFieldErrors } from "@/shared/lib/problem"
import { Button } from "@/shared/ui/button"
import { Input } from "@/shared/ui/input"
import { Label } from "@/shared/ui/label"
import { useCompleteAuthentication } from "../hooks/useCompleteAuthentication"
import { AuthErrorAlert } from "./AuthErrorAlert"

interface RegisterFormProps {
  readonly redirectTarget: string | undefined
}

export function RegisterForm({ redirectTarget }: RegisterFormProps) {
  const completeAuthentication = useCompleteAuthentication(redirectTarget)
  const form = useForm<Registration>({
    resolver: zodResolver(RegisterBody),
    defaultValues: {
      name: "",
      email: "",
      password: "",
    },
  })

  const registerMutation = useRegister({
    mutation: {
      onSuccess: async (user) => {
        await completeAuthentication(user)
      },
      onError: (error) => {
        applyServerFieldErrors(error, form.setError)
      },
    },
  })

  function handleRegister(values: Registration) {
    registerMutation.reset()
    registerMutation.mutate({ data: values })
  }

  const { errors } = form.formState
  const passwordDescribedBy = errors.password
    ? "register-password-hint register-password-error"
    : "register-password-hint"

  return (
    <form
      noValidate
      onSubmit={(event) => {
        void form.handleSubmit(handleRegister)(event)
      }}
      className="space-y-5"
    >
      <div className="space-y-2">
        <Label htmlFor="register-name">Name</Label>
        <Input
          id="register-name"
          type="text"
          autoComplete="name"
          placeholder="Your full name"
          aria-invalid={Boolean(errors.name)}
          aria-describedby={errors.name ? "register-name-error" : undefined}
          {...form.register("name")}
        />
        {errors.name ? (
          <p id="register-name-error" className="text-xs text-destructive">
            {errors.name.message}
          </p>
        ) : null}
      </div>

      <div className="space-y-2">
        <Label htmlFor="register-email">Email</Label>
        <Input
          id="register-email"
          type="email"
          autoComplete="email"
          placeholder="you@company.example"
          aria-invalid={Boolean(errors.email)}
          aria-describedby={errors.email ? "register-email-error" : undefined}
          {...form.register("email")}
        />
        {errors.email ? (
          <p id="register-email-error" className="text-xs text-destructive">
            {errors.email.message}
          </p>
        ) : null}
      </div>

      <div className="space-y-2">
        <Label htmlFor="register-password">Password</Label>
        <Input
          id="register-password"
          type="password"
          autoComplete="new-password"
          placeholder="Choose a password"
          aria-invalid={Boolean(errors.password)}
          aria-describedby={passwordDescribedBy}
          {...form.register("password")}
        />
        <p
          id="register-password-hint"
          className="font-mono text-xs text-muted-foreground"
        >
          {registerBodyPasswordMin}–{registerBodyPasswordMax} characters
        </p>
        {errors.password ? (
          <p id="register-password-error" className="text-xs text-destructive">
            {errors.password.message}
          </p>
        ) : null}
      </div>

      <Button
        type="submit"
        className="min-h-11 w-full sm:min-h-9"
        disabled={registerMutation.isPending}
      >
        {registerMutation.isPending
          ? "Creating account..."
          : "Create account →"}
      </Button>

      <AuthErrorAlert error={registerMutation.error} />
    </form>
  )
}

function applyServerFieldErrors(
  error: unknown,
  setError: ReturnType<typeof useForm<Registration>>["setError"],
) {
  for (const fieldError of extractFieldErrors(error)) {
    if (
      fieldError.field === "name" ||
      fieldError.field === "email" ||
      fieldError.field === "password"
    ) {
      setError(fieldError.field, {
        type: "server",
        message: fieldError.message,
      })
    }
  }
}
