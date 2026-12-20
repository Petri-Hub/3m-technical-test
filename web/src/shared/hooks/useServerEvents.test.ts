import { act, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { useServerEvents } from "./useServerEvents"

class FakeEventSource extends EventTarget {
  static instances: FakeEventSource[] = []

  readonly url: string
  readonly withCredentials: boolean
  closed = false

  constructor(url: string | URL, init?: EventSourceInit) {
    super()
    this.url = String(url)
    this.withCredentials = init?.withCredentials ?? false
    FakeEventSource.instances.push(this)
  }

  emit(eventName: string, data: string) {
    this.dispatchEvent(new MessageEvent(eventName, { data }))
  }

  close() {
    this.closed = true
  }
}

const originalEventSource = globalThis.EventSource

describe("useServerEvents", () => {
  beforeEach(() => {
    FakeEventSource.instances = []
    vi.stubGlobal("EventSource", FakeEventSource)
  })

  afterEach(() => {
    vi.stubGlobal("EventSource", originalEventSource)
  })

  it("connects to the event stream with credentials and forwards matching events", () => {
    const received: string[] = []
    const events = ["ticket.created", "ticket.updated"] as const

    renderHook(() => {
      useServerEvents("/api/v1/events", events, (data) => {
        received.push(data)
      })
    })

    const stream = FakeEventSource.instances[0]
    expect(stream).toBeDefined()
    expect(stream?.url).toBe("/api/v1/events")
    expect(stream?.withCredentials).toBe(true)

    act(() => {
      stream?.emit("ticket.updated", '{"ticket_id":42,"version":2}')
      stream?.emit("unrelated.event", "ignored")
    })

    expect(received).toEqual(['{"ticket_id":42,"version":2}'])
  })

  it("uses the latest handler without reconnecting the event stream", () => {
    const firstHandler = vi.fn<(data: string) => void>()
    const secondHandler = vi.fn<(data: string) => void>()
    const events = ["ticket.updated"] as const

    const { rerender } = renderHook(
      ({ onEvent }: { onEvent: (data: string) => void }) => {
        useServerEvents("/api/v1/events", events, onEvent)
      },
      { initialProps: { onEvent: firstHandler } },
    )

    rerender({ onEvent: secondHandler })

    expect(FakeEventSource.instances).toHaveLength(1)

    const stream = FakeEventSource.instances[0]
    act(() => {
      stream?.emit("ticket.updated", '{"ticket_id":7,"version":3}')
    })

    expect(firstHandler).not.toHaveBeenCalled()
    expect(secondHandler).toHaveBeenCalledWith('{"ticket_id":7,"version":3}')
  })

  it("closes the event stream when the component unmounts", () => {
    const events = ["ticket.created"] as const

    const { unmount } = renderHook(() => {
      useServerEvents("/api/v1/events", events, () => undefined)
    })

    const stream = FakeEventSource.instances[0]
    expect(stream?.closed).toBe(false)

    unmount()

    expect(stream?.closed).toBe(true)
  })
})
