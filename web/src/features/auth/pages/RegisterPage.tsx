import { getRouteApi, Link } from "@tanstack/react-router"
import { AuthShell } from "../components/AuthShell"
import { RegisterForm } from "../components/RegisterForm"

const registerRouteApi = getRouteApi("/register")

export function RegisterPage() {
  const search = registerRouteApi.useSearch()

  return (
    <AuthShell
      eyebrow="New employee account"
      title="Create an account"
      description="Register with your work email to submit and follow support tickets."
      footer={
        <p>
          Already have an account?{" "}
          <Link
            to="/sign-in"
            search={search.redirect ? { redirect: search.redirect } : {}}
            className="focus-ring font-mono text-xs font-medium tracking-wider text-foreground uppercase underline underline-offset-4 hover:text-foreground/80"
          >
            Sign in
          </Link>
        </p>
      }
    >
      <RegisterForm redirectTarget={search.redirect} />
    </AuthShell>
  )
}
