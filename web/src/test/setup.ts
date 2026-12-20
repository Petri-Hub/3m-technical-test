import "@testing-library/jest-dom/vitest"
import { cleanup } from "@testing-library/react"
import { afterAll, afterEach, beforeAll } from "vitest"
import { mockApi } from "./mock-api"

beforeAll(() => {
  stubBrowserApisMissingFromJsdom()
  mockApi.listen({ onUnhandledFrame: "error" })
})

afterEach(() => {
  cleanup()
  mockApi.resetHandlers()
  forgetThemePreference()
})

afterAll(() => {
  mockApi.close()
})

function stubBrowserApisMissingFromJsdom() {
  window.scrollTo = () => undefined
}

function forgetThemePreference() {
  window.localStorage.clear()
  document.documentElement.classList.remove("dark")
  document.documentElement.style.colorScheme = ""
}
