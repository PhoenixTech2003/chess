import { useCallback, useEffect, useRef, useState } from "react"

/** How long a solved puzzle stays on the board before the next one slides in. */
export const AUTO_NEXT_MS = 3000

/**
 * Moving on by itself after a solve, with time to look first: `start` counts down and then runs
 * `then`, unless `cancel` (the person staying, or doing anything else) stops it first.
 */
export function useAutoNext() {
  const [pending, setPending] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const cancel = useCallback(() => {
    clearTimeout(timer.current)
    setPending(false)
  }, [])
  const start = useCallback((then: () => void) => {
    clearTimeout(timer.current)
    setPending(true)
    timer.current = setTimeout(() => {
      setPending(false)
      then()
    }, AUTO_NEXT_MS)
  }, [])
  useEffect(() => () => clearTimeout(timer.current), [])
  return { pending, start, cancel }
}
