import { describe, expect, it } from "vitest"
import { authRedirectSearch, resolveSafeRedirect } from "./redirect"

describe("resolveSafeRedirect", () => {
  it("defaults to the root path when no redirect is provided", () => {
    expect(resolveSafeRedirect(undefined)).toBe("/")
  })

  it("keeps relative in-app paths with query strings and hashes", () => {
    expect(resolveSafeRedirect("/tickets?page=2#top")).toBe(
      "/tickets?page=2#top",
    )
    expect(resolveSafeRedirect("/tickets/42")).toBe("/tickets/42")
  })

  it("falls back to the root path for external or malformed targets", () => {
    expect(resolveSafeRedirect("https://evil.example/phish")).toBe("/")
    expect(resolveSafeRedirect("//evil.example/phish")).toBe("/")
    expect(resolveSafeRedirect("/\\evil.example")).toBe("/")
    expect(resolveSafeRedirect("tickets")).toBe("/")
  })

  it("falls back to the root path when the redirect points to an auth screen", () => {
    expect(resolveSafeRedirect("/sign-in")).toBe("/")
    expect(resolveSafeRedirect("/sign-in?redirect=%2Ftickets")).toBe("/")
    expect(resolveSafeRedirect("/register")).toBe("/")
  })
})

describe("authRedirectSearch", () => {
  it("reads string redirect search params and ignores non-string values", () => {
    expect(authRedirectSearch.parse({ redirect: "/tickets/12" })).toEqual({
      redirect: "/tickets/12",
    })
    expect(authRedirectSearch.parse({ redirect: 123 })).toEqual({
      redirect: undefined,
    })
  })
})
