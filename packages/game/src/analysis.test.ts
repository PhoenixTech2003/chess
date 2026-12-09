import { describe, expect, test } from "bun:test"
import { Chess } from "chess.js"
import {
  buildReview,
  gameAccuracy,
  moveAccuracy,
  openingFromUrl,
  openingName,
  readPgn,
  splitPgn,
  winPercent,
} from "./analysis"

describe("accuracy", () => {
  test("an even position is a coin flip", () => {
    expect(winPercent(0)).toBe(50)
    expect(winPercent(500)).toBeGreaterThan(80)
  })
  test("keeping the winning chance is full accuracy, throwing it away is none", () => {
    expect(moveAccuracy(60, 60)).toBeCloseTo(100, 0)
    expect(moveAccuracy(60, 70)).toBeCloseTo(100, 0)
    expect(moveAccuracy(90, 10)).toBeLessThan(1)
  })
  test("one big mistake costs more than a plain average would", () => {
    // White keeps 55% for 20 moves, then its 21st drops it to 20%; Black never loses anything.
    const win = [...Array.from({ length: 41 }, () => 55), 20]
    const { w, b } = gameAccuracy(win)
    const plain = (20 * 100 + moveAccuracy(55, 20)) / 21
    expect(w).toBeLessThan(plain - 10)
    expect(b).toBe(100)
  })
})

describe("buildReview", () => {
  test("rates a blunder and scores from White's side", () => {
    const chess = new Chess()
    chess.move("f3")
    chess.move("e5")
    chess.move("g4")
    chess.move("Qh4")
    const moves = chess.history({ verbose: true })
    const review = buildReview(moves, [
      { bestMove: "e2e4", score: { cp: 30 } },
      { bestMove: "e7e5", score: { cp: 20 } },
      { bestMove: "e2e4", score: { cp: -60 } },
      { bestMove: "d8h4", score: { mate: 1 } },
      { bestMove: null, score: { mate: 0 } },
    ])
    expect(review.evals[0]).toBe(30)
    expect(review.evals[3]).toBeLessThan(-9000)
    expect(review.evals[4]).toBeLessThan(-9000)
    expect(review.moves[2]?.rating).toBe("blunder")
    expect(review.moves[3]?.rating).toBe("best")
    expect(review.accuracy.b).toBeGreaterThan(review.accuracy.w)
  })
})

describe("PGN", () => {
  const two = `[Event "One"]
[White "You"]
[Black "Them"]

1. e4 e5 2. Nf3 Nc6 1-0

[Event "Two"]
[White "Them"]
[Black "You"]

1. d4 d5 0-1
`
  test("splits a file into games", () => {
    const games = splitPgn(two)
    expect(games).toHaveLength(2)
    expect(readPgn(games[0] ?? "")?.headers.Event).toBe("One")
    expect(readPgn(games[1] ?? "")?.chess.history()).toEqual(["d4", "d5"])
  })
  test("skips games from a set-up position", () => {
    expect(readPgn('[SetUp "1"]\n[FEN "8/8/8/8/8/8/8/K6k w - - 0 1"]\n\n1. Kb1 *')).toBeNull()
    expect(readPgn("not a game")).toBeNull()
  })
})

describe("openings", () => {
  test("names the longest match", () => {
    expect(openingName(["e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5", "c3"])).toBe("Italian Game")
    expect(openingName(["e4", "c5", "Nf3"])).toBe("Sicilian Defence")
    expect(openingName(["a3"])).toBeNull()
  })
  test("reads chess.com's opening links", () => {
    const url = (slug: string) => openingFromUrl(`https://www.chess.com/openings/${slug}`)
    expect(url("Sicilian-Defense-Alapin-Variation-2...d5")).toBe("Sicilian Defense")
    expect(url("Queens-Gambit-Declined-Exchange-Variation...10.cxd5-c6")).toBe(
      "Queen’s Gambit Declined",
    )
    expect(url("Reti-Opening-1...d5-2.e3-g6")).toBe("Reti Opening")
    expect(url("Kings-Indian-Defense-Orthodox")).toBe("King’s Indian Defense")
  })
})
