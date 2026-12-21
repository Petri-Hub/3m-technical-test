import { useEffect, useEffectEvent, useState } from "react"

export interface Countdown {
  readonly remainingSeconds: number
}

const ONE_SECOND_MS = 1000

export function useCountdown(
  seconds: number,
  onComplete: () => void,
): Countdown {
  const [remainingSeconds, setRemainingSeconds] = useState(seconds)
  const handleComplete = useEffectEvent(onComplete)

  useEffect(() => {
    let current = seconds
    let completed = false

    const intervalId = window.setInterval(() => {
      current -= 1
      setRemainingSeconds(Math.max(current, 0))

      if (current <= 0 && !completed) {
        completed = true
        window.clearInterval(intervalId)
        handleComplete()
      }
    }, ONE_SECOND_MS)

    return () => {
      window.clearInterval(intervalId)
    }
  }, [seconds])

  return { remainingSeconds }
}
