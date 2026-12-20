import { describeProblem } from "@/shared/lib/problem"

interface AuthErrorAlertProps {
  readonly error: unknown
}

export function AuthErrorAlert({ error }: AuthErrorAlertProps) {
  if (error === null || error === undefined) {
    return null
  }

  return (
    <div
      role="alert"
      className="mt-4 border border-destructive/40 bg-destructive/5 px-3 py-2.5 text-sm text-destructive"
    >
      {describeProblem(error)}
    </div>
  )
}
