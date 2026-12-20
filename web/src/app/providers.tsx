import { useState, type ReactNode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { ThemeProvider } from "./ThemeProvider"

const MAX_QUERY_RETRIES = 2

export function AppProviders({
  children,
  queryClient,
}: {
  children: ReactNode
  queryClient?: QueryClient
}) {
  const [defaultQueryClient] = useState(createQueryClient)

  return (
    <QueryClientProvider client={queryClient ?? defaultQueryClient}>
      <ThemeProvider>{children}</ThemeProvider>
    </QueryClientProvider>
  )
}

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        retry: (failureCount, error) => {
          if (isClientError(error)) {
            return false
          }

          return failureCount < MAX_QUERY_RETRIES
        },
      },
      mutations: {
        retry: false,
      },
    },
  })
}

function isClientError(error: unknown): boolean {
  if (typeof error !== "object" || error === null || !("status" in error)) {
    return false
  }

  const status = error.status

  return typeof status === "number" && status >= 400 && status < 500
}
