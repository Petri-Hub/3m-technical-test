import "@testing-library/jest-dom/vitest"
import { cleanup } from "@testing-library/react"
import { afterAll, afterEach, beforeAll } from "vitest"
import { mockApi } from "./mock-api"

beforeAll(() => {
  stubBrowserApisMissingFromJsdom()
  startApiMock()
})

afterEach(() => {
  unmountRenderedComponents()
  resetApiMockHandlers()
  forgetThemePreference()
})

afterAll(() => {
  stopApiMock()
})

function stubBrowserApisMissingFromJsdom() {
  window.scrollTo = () => undefined
}

function startApiMock() {
  mockApi.listen({ onUnhandledFrame: "error" })
}

function unmountRenderedComponents() {
  cleanup()
}

function resetApiMockHandlers() {
  mockApi.resetHandlers()
}

function forgetThemePreference() {
  window.localStorage.clear()
  document.documentElement.classList.remove("dark")
  document.documentElement.style.colorScheme = ""
}

function stopApiMock() {
  mockApi.close()
}
