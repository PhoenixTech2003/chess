export type TimeControl = {
  id: string
  label: string
  initialMs: number
  incrementMs: number
} | null

export const TIME_CONTROLS = ["Untimed", "3+2", "5+0", "10+0", "15+10", "30+0"] as const
export type TimeControlId = (typeof TIME_CONTROLS)[number]

/** "15+10" is 15 minutes each plus 10 seconds per move. "Untimed" is null. */
export function parseTimeControl(id: TimeControlId): TimeControl {
  if (id === "Untimed") return null
  const [minutes, increment] = id.split("+").map(Number)
  return {
    id,
    label: id,
    initialMs: (minutes ?? 0) * 60_000,
    incrementMs: (increment ?? 0) * 1000,
  }
}

export function formatClock(ms: number): string {
  const clamped = Math.max(0, ms)
  if (clamped < 10_000) return (clamped / 1000).toFixed(1)
  const total = Math.ceil(clamped / 1000)
  const minutes = Math.floor(total / 60)
  const seconds = total % 60
  return `${minutes}:${String(seconds).padStart(2, "0")}`
}

export function describeClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const minutes = Math.floor(total / 60)
  const seconds = total % 60
  const parts = []
  if (minutes) parts.push(`${minutes} minute${minutes === 1 ? "" : "s"}`)
  parts.push(`${seconds} second${seconds === 1 ? "" : "s"}`)
  return parts.join(" ")
}
