import { useState, type ReactNode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { isApiError } from "@/shared/lib/api"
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
  return isApiError(error) && isClientErrorStatus(error.status)
}

function isClientErrorStatus(status: number): boolean {
  return status >= 400 && status < 500
}
