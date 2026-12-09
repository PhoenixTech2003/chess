import { describe, expect, test } from "bun:test"
import type { GameReview } from "./analysis"
import { betterMove, evalText, framesOf, mistakePlies, reviewLine } from "./replay"

const PGN = "1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0"

const review: GameReview = {
  evals: [20, 30, 25, 40, 900, 9999, 9999, 9999],
  accuracy: { w: 92, b: 41 },
  moves: [
    { san: "e4", lan: "e2e4", color: "w", rating: "best", lossCp: 0, best: "e2e4" },
    { san: "e5", lan: "e7e5", color: "b", rating: "good", lossCp: 5, best: "e7e5" },
    { san: "Qh5", lan: "d1h5", color: "w", rating: "mistake", lossCp: 80, best: "g1f3" },
    { san: "Nc6", lan: "b8c6", color: "b", rating: "good", lossCp: 10, best: "b8c6" },
    { san: "Bc4", lan: "f1c4", color: "w", rating: "best", lossCp: 0, best: "f1c4" },
    { san: "Nf6", lan: "g8f6", color: "b", rating: "blunder", lossCp: 900, best: "g7g6" },
    { san: "Qxf7#", lan: "h5f7", color: "w", rating: "best", lossCp: 0, best: "h5f7" },
  ],
}

describe("framesOf", () => {
  test("has the start and every move, with the mated king in check", () => {
    const frames = framesOf(PGN)
    expect(frames).toHaveLength(8)
    expect(frames[0]?.move).toBeNull()
    expect(frames.at(-1)?.check).toBe("e8")
  })

  test("is empty for text that isn't a game", () => {
    expect(framesOf("not a game")).toEqual([])
  })
})

describe("review helpers", () => {
  test("finds the player's mistakes, not the opponent's", () => {
    expect(mistakePlies(review, "w")).toEqual([3])
    expect(mistakePlies(review, "b")).toEqual([6])
  })

  test("suggests Stockfish's move only after a weak one", () => {
    expect(betterMove(review, 3)).toEqual({ from: "g1", to: "f3" })
    expect(betterMove(review, 1)).toBeNull()
    expect(betterMove(null, 3)).toBeNull()
  })

  test("Iris reacts to whose move it was", () => {
    expect(reviewLine(review, 3, "w").mood).toBe("disappointed")
    expect(reviewLine(review, 6, "w").mood).toBe("smug")
    expect(reviewLine(review, 0, "w").line).toContain("92%")
  })

  test("scores read as words", () => {
    expect(evalText(0)).toBe("Even")
    expect(evalText(150)).toBe("White +1.5")
    expect(evalText(-9999)).toBe("Black mates")
  })
})
