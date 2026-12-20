import { HttpResponse, http } from "msw"
import { describe, expect, it } from "vitest"
import { getCurrentUser, signOut } from "@/api/endpoints/auth/auth"
import { mockApi } from "@/test/mock-api"
import { ApiError, apiFetch } from "./api"

describe("apiFetch and generated MSW defaults", () => {
  it("returns contract-shaped responses from the default MSW handlers", async () => {
    const profile = await getCurrentUser()

    expect(profile.id).toBeGreaterThanOrEqual(1)
    expect(profile.email).toContain("@")
    expect(["EMPLOYEE", "SUPPORT"]).toContain(profile.role)
  })

  it("handles 204 no-content responses without throwing", async () => {
    await expect(signOut()).resolves.toBeUndefined()
  })

  it("throws ApiError with Problem Details metadata on error responses", async () => {
    mockApi.use(
      http.get("*/api/v1/auth/me", () =>
        HttpResponse.json(
          {
            type: "/problems/unauthenticated",
            title: "Authentication required",
            status: 401,
            detail: "Session cookie missing",
          },
          {
            status: 401,
            headers: { "Content-Type": "application/problem+json" },
          },
        ),
      ),
    )

    await expect(apiFetch("/api/v1/auth/me")).rejects.toMatchObject({
      name: "ApiError",
      status: 401,
      type: "/problems/unauthenticated",
      title: "Authentication required",
      detail: "Session cookie missing",
      message: "Session cookie missing",
    })
  })

  it("throws ApiError with fallback metadata on non-problem error responses", async () => {
    mockApi.use(
      http.get(
        "*/api/v1/auth/me",
        () => new HttpResponse("gateway timeout", { status: 504 }),
      ),
    )

    let caught: unknown
    try {
      await apiFetch("/api/v1/auth/me")
    } catch (error) {
      caught = error
    }

    expect(caught).toBeInstanceOf(ApiError)
    if (caught instanceof ApiError) {
      expect(caught.status).toBe(504)
      expect(caught.type).toBe("about:blank")
      expect(caught.body).toBe("gateway timeout")
    }
  })
})
