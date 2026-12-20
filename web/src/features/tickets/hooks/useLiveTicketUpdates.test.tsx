import type { ReactNode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import {
  getGetTicketQueryKey,
  getListTicketsQueryKey,
} from "@/api/endpoints/tickets/tickets"
import type { TicketDetail } from "@/api/model"
import { useLiveTicketUpdates } from "./useLiveTicketUpdates"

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

describe("useLiveTicketUpdates", () => {
  beforeEach(() => {
    FakeEventSource.instances = []
    vi.stubGlobal("EventSource", FakeEventSource)
  })

  afterEach(() => {
    vi.stubGlobal("EventSource", originalEventSource)
  })

  it("invalidates ticket list queries and the changed ticket detail on ticket.created", () => {
    const queryClient = createSeededQueryClient()

    renderHook(
      () => {
        useLiveTicketUpdates()
      },
      {
        wrapper: createQueryWrapper(queryClient),
      },
    )

    const stream = FakeEventSource.instances[0]
    expect(stream?.url).toBe("/api/v1/events")
    expect(stream?.withCredentials).toBe(true)

    act(() => {
      stream?.emit("ticket.created", '{"ticket_id":42,"version":1}')
    })

    expect(isQueryInvalidated(queryClient, getListTicketsQueryKey())).toBe(true)
    expect(
      isQueryInvalidated(
        queryClient,
        getListTicketsQueryKey({ status: ["OPEN"], page: 2 }),
      ),
    ).toBe(true)
    expect(isQueryInvalidated(queryClient, getGetTicketQueryKey(42))).toBe(true)
    expect(isQueryInvalidated(queryClient, getGetTicketQueryKey(99))).toBe(
      false,
    )
  })

  it("invalidates ticket list queries and only the changed ticket detail on ticket.updated", () => {
    const queryClient = createSeededQueryClient()

    renderHook(
      () => {
        useLiveTicketUpdates()
      },
      {
        wrapper: createQueryWrapper(queryClient),
      },
    )

    const stream = FakeEventSource.instances[0]

    act(() => {
      stream?.emit("ticket.updated", '{"ticket_id":99,"version":3}')
    })

    expect(isQueryInvalidated(queryClient, getListTicketsQueryKey())).toBe(true)
    expect(isQueryInvalidated(queryClient, getGetTicketQueryKey(99))).toBe(true)
    expect(isQueryInvalidated(queryClient, getGetTicketQueryKey(42))).toBe(
      false,
    )
  })

  it("ignores malformed event payloads without invalidating queries", () => {
    const queryClient = createSeededQueryClient()

    renderHook(
      () => {
        useLiveTicketUpdates()
      },
      {
        wrapper: createQueryWrapper(queryClient),
      },
    )

    const stream = FakeEventSource.instances[0]

    act(() => {
      stream?.emit("ticket.updated", "not-json")
      stream?.emit("ticket.updated", '{"ticket_id":0,"version":1}')
      stream?.emit("ticket.created", '{"unexpected":true}')
    })

    expect(isQueryInvalidated(queryClient, getListTicketsQueryKey())).toBe(
      false,
    )
    expect(isQueryInvalidated(queryClient, getGetTicketQueryKey(42))).toBe(
      false,
    )
    expect(isQueryInvalidated(queryClient, getGetTicketQueryKey(99))).toBe(
      false,
    )
  })

  it("closes the event stream when unmounted", () => {
    const queryClient = createSeededQueryClient()

    const { unmount } = renderHook(
      () => {
        useLiveTicketUpdates()
      },
      {
        wrapper: createQueryWrapper(queryClient),
      },
    )

    const stream = FakeEventSource.instances[0]
    expect(stream?.closed).toBe(false)

    unmount()

    expect(stream?.closed).toBe(true)
  })
})

function createSeededQueryClient() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  })

  queryClient.setQueryData(getListTicketsQueryKey(), {
    items: [],
    total: 0,
    page: 1,
    page_size: 25,
  })
  queryClient.setQueryData(
    getListTicketsQueryKey({ status: ["OPEN"], page: 2 }),
    {
      items: [],
      total: 0,
      page: 2,
      page_size: 25,
    },
  )
  queryClient.setQueryData(getGetTicketQueryKey(42), createTicketDetail(42))
  queryClient.setQueryData(getGetTicketQueryKey(99), createTicketDetail(99))

  return queryClient
}

function createTicketDetail(id: number): TicketDetail {
  return {
    id,
    title: `Ticket ${String(id)}`,
    description: "Seeded ticket detail for live update test.",
    category: "IT",
    priority: "HIGH",
    status: "OPEN",
    reporter: { id: 1, name: "Jordan Lee" },
    assignee: null,
    version: 1,
    created_at: "2026-12-20T00:00:00Z",
    updated_at: "2026-12-20T00:00:00Z",
    history: [],
  }
}

function createQueryWrapper(queryClient: QueryClient) {
  return function QueryWrapper({ children }: { readonly children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    )
  }
}

function isQueryInvalidated(
  queryClient: QueryClient,
  queryKey: readonly unknown[],
): boolean {
  return queryClient.getQueryState(queryKey)?.isInvalidated ?? false
}
