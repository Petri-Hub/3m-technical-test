import { renderHook } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { useClickSound } from "./useClickSound"

describe("useClickSound", () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("listens for presses on the whole document and stops when unmounted", () => {
    const addListener = vi.spyOn(document, "addEventListener")
    const removeListener = vi.spyOn(document, "removeEventListener")

    const { unmount } = renderHook(() => {
      useClickSound()
    })

    const addedEvents = addListener.mock.calls.map(([type]) => type)
    expect(addedEvents).toEqual(
      expect.arrayContaining(["pointerdown", "keydown", "click"]),
    )

    unmount()

    const removedEvents = removeListener.mock.calls.map(([type]) => type)
    expect(removedEvents).toEqual(
      expect.arrayContaining(["pointerdown", "keydown", "click"]),
    )
  })

  it("stays silent when the browser has no audio support", () => {
    renderHook(() => {
      useClickSound()
    })

    expect(() => {
      document.dispatchEvent(new PointerEvent("pointerdown", { button: 0 }))
    }).not.toThrow()
  })
})
