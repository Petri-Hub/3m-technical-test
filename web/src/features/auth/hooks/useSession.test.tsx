import { renderHook, waitFor } from "@testing-library/react"
import { HttpResponse, http } from "msw"
import type { ReactNode } from "react"
import { describe, expect, it } from "vitest"
import {
  getGetCurrentUserMockHandler,
  getGetCurrentUserResponseMock,
} from "@/api/endpoints/auth/auth.msw"
import { Role } from "@/api/model"
import { AppProviders, createQueryClient } from "@/app/providers"
import { mockApi } from "@/test/mock-api"
import { useSession } from "./useSession"

describe("useSession", () => {
  it("returns the signed-in user profile when current user succeeds", async () => {
    const profile = getGetCurrentUserResponseMock({
      id: 4,
      name: "Ana Lima",
      email: "ana@company.example",
      role: Role.EMPLOYEE,
    })
    mockApi.use(getGetCurrentUserMockHandler(profile))

    const { result } = renderHook(() => useSession(), {
      wrapper: createWrapper(),
    })

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })

    expect(result.current.isAuthenticated).toBe(true)
    expect(result.current.user).toEqual(profile)
    expect(result.current.error).toBeNull()
  })

  it("returns no user and clears the error when current user responds with 401", async () => {
    mockApi.use(
      http.get("*/api/v1/auth/me", () =>
        HttpResponse.json(
          {
            type: "/problems/unauthenticated",
            title: "Authentication required",
            status: 401,
          },
          {
            status: 401,
            headers: { "Content-Type": "application/problem+json" },
          },
        ),
      ),
    )

    const { result } = renderHook(() => useSession(), {
      wrapper: createWrapper(),
    })

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })

    expect(result.current.isAuthenticated).toBe(false)
    expect(result.current.user).toBeNull()
    expect(result.current.error).toBeNull()
  })
})

function createWrapper() {
  const queryClient = createQueryClient()

  return function Wrapper({ children }: { readonly children: ReactNode }) {
    return <AppProviders queryClient={queryClient}>{children}</AppProviders>
  }
}
