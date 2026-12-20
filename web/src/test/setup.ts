import "@testing-library/jest-dom/vitest"
import { cleanup } from "@testing-library/react"
import { afterAll, afterEach, beforeAll, vi } from "vitest"
import { mockApi } from "./mock-api"

beforeAll(() => {
  stubBrowserApisMissingFromJsdom()
  startApiMock()
})

afterEach(() => {
  cleanup()
  resetApiMockHandlers()
  forgetThemePreference()
})

afterAll(() => {
  stopApiMock()
})

function stubBrowserApisMissingFromJsdom() {
  window.scrollTo = () => undefined
  vi.stubGlobal("EventSource", SilentEventSource)
}

function startApiMock() {
  mockApi.listen({ onUnhandledFrame: "error" })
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

class SilentEventSource extends EventTarget {
  close = () => undefined
}
