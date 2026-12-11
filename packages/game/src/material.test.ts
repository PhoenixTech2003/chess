import { describe, expect, test } from "bun:test"
import { Chess } from "chess.js"
import { materialAdvantage } from "./material"
import { trackPieces } from "./pieces"

const advantage = (fen: string) => materialAdvantage(trackPieces(new Chess(fen)))

describe("materialAdvantage", () => {
  test("level at the start", () => {
    expect(materialAdvantage(trackPieces(new Chess()))).toEqual({
      w: { captured: [], points: 0 },
      b: { captured: [], points: 0 },
    })
  })

  test("a side up a knight leads by 3", () => {
    const result = advantage("rnbqkb1r/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1")
    expect(result.w).toEqual({ captured: ["n"], points: 3 })
    expect(result.b).toEqual({ captured: [], points: 0 })
  })

  test("an even trade shows on both sides with no points", () => {
    const result = advantage("rnbqkb1r/pppppppp/8/8/8/8/PPPPPPPP/R1BQKBNR w KQkq - 0 1")
    expect(result.w).toEqual({ captured: ["n"], points: 0 })
    expect(result.b).toEqual({ captured: ["n"], points: 0 })
  })

  test("a rook for a bishop and pawn: both show what they took, only the net lead gets points", () => {
    const result = advantage("rn1qkbnr/1ppppppp/8/8/8/8/PPPPPPPP/1NBQKBNR w Kkq - 0 1")
    expect(result.b).toEqual({ captured: ["r"], points: 1 })
    expect(result.w).toEqual({ captured: ["b", "p"], points: 0 })
  })

  test("a promoted pawn isn't counted as captured", () => {
    const result = advantage("rnbqkbnr/pppppppp/8/8/8/8/1PPPPPPP/RNBQKBNQ w Qkq - 0 1")
    expect(result.b.captured).toEqual(["r"])
    expect(result.w).toEqual({ captured: [], points: 3 })
  })
})
