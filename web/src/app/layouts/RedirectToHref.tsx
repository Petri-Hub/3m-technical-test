import { useEffect } from "react"
import { useRouter } from "@tanstack/react-router"
import { SessionCheckFallback } from "./SessionCheckFallback"

export function RedirectToHref({ href }: { readonly href: string }) {
  const appRouter = useRouter()

  useEffect(() => {
    void appRouter.navigate({ href, replace: true })
  }, [appRouter, href])

  return <SessionCheckFallback />
}
