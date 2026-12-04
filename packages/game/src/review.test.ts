import { describe, expect, test } from "bun:test"
import { moodForPlayerMove, reviewMove, scoreToCp, standingFor, worthComment } from "./review"

const quiet = { lan: "a1a2", san: "Ra2", captured: undefined, promotion: undefined }

describe("reviewMove", () => {
  test("Stockfish's own move is best whatever the scores say", () => {
    expect(
      reviewMove({ move: quiet, best: "a1a2", before: { cp: 30 }, after: { cp: 200 } }).rating,
    ).toBe("best")
  })

  test("rates by centipawns given away", () => {
    const rate = (before: number, after: number) =>
      reviewMove({ move: quiet, best: "e2e4", before: { cp: before }, after: { cp: after } }).rating
    expect(rate(30, 0)).toBe("good")
    expect(rate(30, 60)).toBe("pointless")
    expect(rate(30, 200)).toBe("mistake")
    expect(rate(30, 400)).toBe("blunder")
  })

  test("a small loss with a capture is a mistake, not pointless", () => {
    const capture = { lan: "c4f7", san: "Bxf7+", captured: "p" as const, promotion: undefined }
    expect(
      reviewMove({ move: capture, best: "c4b3", before: { cp: 30 }, after: { cp: 100 } }).rating,
    ).toBe("mistake")
  })

  test("missing a mate is a blunder, but winning by a little less isn't", () => {
    expect(
      reviewMove({ move: quiet, best: "d1h5", before: { mate: 2 }, after: { cp: -300 } }).rating,
    ).toBe("blunder")
    expect(
      reviewMove({ move: quiet, best: "d1h5", before: { cp: 1800 }, after: { cp: -1500 } }).rating,
    ).toBe("best")
  })

  test("walking into mate is a blunder", () => {
    expect(
      reviewMove({ move: quiet, best: "e2e4", before: { cp: 0 }, after: { mate: 1 } }).rating,
    ).toBe("blunder")
  })
})

describe("scores and moods", () => {
  test("mate scores order correctly against centipawns", () => {
    expect(scoreToCp({ mate: 1 })).toBeGreaterThan(scoreToCp({ mate: 5 }))
    expect(scoreToCp({ mate: -1 })).toBeLessThan(scoreToCp({ cp: -2000 }))
    expect(scoreToCp({ mate: 0 })).toBe(-10_000)
  })

  test("standing reads the opponent's score from the player's side", () => {
    expect(standingFor({ cp: -400 })).toBe("winning")
    expect(standingFor({ cp: 0 })).toBe("equal")
    expect(standingFor({ mate: 3 })).toBe("losing")
  })

  test("Iris only praises a best move that captures or checks", () => {
    expect(moodForPlayerMove("best", { san: "Nf3", captured: undefined })).toBe("neutral")
    expect(moodForPlayerMove("best", { san: "Nxe5", captured: "p" })).toBe("impressed")
    expect(worthComment("best", "neutral")).toBe(false)
    expect(worthComment("best", "impressed")).toBe(true)
    expect(worthComment("blunder", "alarmed")).toBe(true)
    expect(worthComment("good", "neutral")).toBe(false)
  })
})
