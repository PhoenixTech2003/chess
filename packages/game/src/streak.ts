/** Days in a row with something done (a game played, a puzzle solved), on the person's clock. */
export type DailyStreak = {
  /** Days in a row up to today; still counts through yesterday until today ends. */
  current: number
  best: number
  doneToday: boolean
  /** The last seven days, today last. */
  week: { label: string; done: boolean; today: boolean }[]
}

const LETTERS = ["S", "M", "T", "W", "T", "F", "S"]

// A local calendar day as a whole number, the same across daylight-saving changes.
const dayOf = (time: number) => {
  const date = new Date(time)
  return Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000)
}

export function dailyStreak(times: readonly number[], now = Date.now()): DailyStreak {
  const days = new Set(times.map(dayOf))
  const today = dayOf(now)

  let current = 0
  for (let day = days.has(today) ? today : today - 1; days.has(day); day--) current++

  let best = 0
  let run = 0
  let previous = Number.NaN
  for (const day of [...days].sort((a, b) => a - b)) {
    run = day === previous + 1 ? run + 1 : 1
    best = Math.max(best, run)
    previous = day
  }

  const date = new Date(now)
  const week = Array.from({ length: 7 }, (_, i) => {
    const day = today - 6 + i
    const weekday = new Date(date.getFullYear(), date.getMonth(), date.getDate() - 6 + i).getDay()
    return { label: LETTERS[weekday] ?? "", done: days.has(day), today: day === today }
  })
  return { current, best, doneToday: days.has(today), week }
}
