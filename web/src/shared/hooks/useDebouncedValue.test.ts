import { act, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { useDebouncedValue } from "./useDebouncedValue"

describe("useDebouncedValue", () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it("returns the initial value immediately and delays subsequent updates", () => {
    const hook = renderHook(
      ({ value, delayMs }: { value: string; delayMs: number }) =>
        useDebouncedValue(value, delayMs),
      { initialProps: { value: "initial", delayMs: 300 } },
    )

    expect(hook.result.current).toBe("initial")

    hook.rerender({ value: "updated", delayMs: 300 })

    act(() => {
      vi.advanceTimersByTime(299)
    })
    expect(hook.result.current).toBe("initial")

    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(hook.result.current).toBe("updated")
  })

  it("resets the delay when the value changes again before the timer elapses", () => {
    const hook = renderHook(
      ({ value }: { value: string }) => useDebouncedValue(value, 300),
      { initialProps: { value: "" } },
    )

    hook.rerender({ value: "v" })
    act(() => {
      vi.advanceTimersByTime(200)
    })

    hook.rerender({ value: "vp" })
    act(() => {
      vi.advanceTimersByTime(200)
    })
    expect(hook.result.current).toBe("")

    hook.rerender({ value: "vpn" })
    act(() => {
      vi.advanceTimersByTime(300)
    })
    expect(hook.result.current).toBe("vpn")
  })

  it("cancels pending timers on unmount", () => {
    const hook = renderHook(
      ({ value }: { value: string }) => useDebouncedValue(value, 300),
      { initialProps: { value: "first" } },
    )

    hook.rerender({ value: "second" })
    hook.unmount()

    act(() => {
      vi.advanceTimersByTime(300)
    })

    expect(hook.result.current).toBe("first")
  })
})
