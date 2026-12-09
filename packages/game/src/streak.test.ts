import { describe, expect, test } from "bun:test"
import { dailyStreak } from "./streak"

// Noon on Wednesday 9 December 2026, local time.
const now = new Date(2026, 11, 9, 12).getTime()
const daysAgo = (n: number, hour = 10) => new Date(2026, 11, 9 - n, hour).getTime()

describe("dailyStreak", () => {
  test("counts days in a row up to today", () => {
    const streak = dailyStreak([daysAgo(0), daysAgo(0, 8), daysAgo(1), daysAgo(2)], now)
    expect(streak.current).toBe(3)
    expect(streak.doneToday).toBe(true)
  })

  test("yesterday's streak holds until today ends", () => {
    const streak = dailyStreak([daysAgo(1), daysAgo(2)], now)
    expect(streak.current).toBe(2)
    expect(streak.doneToday).toBe(false)
  })

  test("a missed day ends it, but the best run is remembered", () => {
    const streak = dailyStreak(
      [daysAgo(2), daysAgo(10), daysAgo(11), daysAgo(12), daysAgo(13)],
      now,
    )
    expect(streak.current).toBe(0)
    expect(streak.best).toBe(4)
  })

  test("the week ends today, with weekday letters", () => {
    const { week } = dailyStreak([daysAgo(0), daysAgo(3)], now)
    expect(week.map((day) => day.label).join("")).toBe("TFSSMTW")
    expect(week.map((day) => day.done)).toEqual([false, false, false, true, false, false, true])
    expect(week.at(-1)?.today).toBe(true)
  })

  test("nothing yet", () => {
    expect(dailyStreak([], now)).toMatchObject({ current: 0, best: 0, doneToday: false })
  })
})
