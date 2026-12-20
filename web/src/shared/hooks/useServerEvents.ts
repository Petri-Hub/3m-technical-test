import { useEffect, useEffectEvent } from "react"
import { apiUrl } from "@/shared/lib/api"

export function useServerEvents(
  path: string,
  eventNames: readonly string[],
  onEvent: (data: string) => void,
) {
  const handleEvent = useEffectEvent((event: Event) => {
    if (event instanceof MessageEvent && typeof event.data === "string") {
      onEvent(event.data)
    }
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
