import { getRouteApi, Link } from "@tanstack/react-router"
import { AuthShell } from "../components/AuthShell"
import { DemoSignIn } from "../components/DemoSignIn"
import { SignInForm } from "../components/SignInForm"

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
          <Link
            to="/register"
            search={search.redirect ? { redirect: search.redirect } : {}}
            className="focus-ring font-mono text-xs font-medium tracking-wider text-foreground uppercase underline underline-offset-4 hover:text-foreground/80"
          >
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
