import { useEffect } from "react"
import { playClick, unlockSound } from "@/shared/lib/clickSound"

const LISTENER_OPTIONS = { capture: true, passive: true } as const
const PRIMARY_BUTTON = 0

export function useClickSound() {
  useEffect(() => {
    listenForPresses()

    return stopListeningForPresses
  }, [])
}

function listenForPresses() {
  document.addEventListener("pointerdown", handlePointerDown, LISTENER_OPTIONS)
  document.addEventListener("keydown", unlockSound, LISTENER_OPTIONS)
  document.addEventListener("click", handleKeyboardClick, LISTENER_OPTIONS)
}

function stopListeningForPresses() {
  document.removeEventListener(
    "pointerdown",
    handlePointerDown,
    LISTENER_OPTIONS,
  )
  document.removeEventListener("keydown", unlockSound, LISTENER_OPTIONS)
  document.removeEventListener("click", handleKeyboardClick, LISTENER_OPTIONS)
}

function handlePointerDown(event: PointerEvent) {
  unlockSound()

  if (event.button === PRIMARY_BUTTON) {
    playClick()
  }
}

function handleKeyboardClick(event: MouseEvent) {
  if (isKeyboardClick(event)) {
    playClick()
  }
}

function isKeyboardClick(event: MouseEvent): boolean {
  return event.detail === 0
}
