import { useCallback, useEffect, useRef, useState } from "react"

/** How long a solved puzzle stays on the board before the next one comes in, by default. */
export const AUTO_NEXT_SECONDS = 3

/** The waits a person can choose from; 0 means the next puzzle waits for them. */
export const AUTO_NEXT_CHOICES: { seconds: number; name: string }[] = [
  { seconds: 0, name: "Off" },
  { seconds: 2, name: "2 seconds" },
  { seconds: 3, name: "3 seconds" },
  { seconds: 5, name: "5 seconds" },
  { seconds: 10, name: "10 seconds" },
]

/**
 * Moving on by itself after a solve, with time to look first: `start` counts down `seconds` and
 * then runs `then`, unless `cancel` (the person staying, or doing anything else) stops it first.
 * With `seconds` at 0 nothing moves on by itself.
 */
export function useAutoNext(seconds: number) {
  const [pending, setPending] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const cancel = useCallback(() => {
    clearTimeout(timer.current)
    setPending(false)
  }, [])
  const start = useCallback(
    (then: () => void) => {
      clearTimeout(timer.current)
      if (seconds <= 0) return
      setPending(true)
      timer.current = setTimeout(() => {
        setPending(false)
        then()
      }, seconds * 1000)
    },
    [seconds],
  )
  useEffect(() => () => clearTimeout(timer.current), [])
  return { pending, start, cancel, ms: seconds * 1000 }
}
