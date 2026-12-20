import { useEffect, useEffectEvent } from "react"
import { apiUrl } from "@/shared/lib/api"

export function useServerEvents(
  path: string,
  eventNames: readonly string[],
  onEvent: (data: string) => void,
) {
  const handleEvent = useEffectEvent((event: Event) => {
    if (!isMessageEvent(event)) {
      return
    }

    if (!isEventDataPlainText(event)) {
      return
    }

    onEvent(event.data)
  })

  useEffect(() => {
    const stream = new EventSource(`${apiUrl}${path}`, {
      withCredentials: true,
    })

    eventNames.forEach((name) => {
      stream.addEventListener(name, handleEvent)
    })

    return () => {
      stream.close()
    }
  }, [path, eventNames])
}

function isMessageEvent(event: Event): event is MessageEvent {
  return event instanceof MessageEvent
}

function isEventDataPlainText(
  event: MessageEvent,
): event is MessageEvent<string> {
  return typeof event.data === "string"
}
