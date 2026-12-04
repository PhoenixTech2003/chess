import { describe, expect, test } from "bun:test"
import { Chess } from "chess.js"
import { materialAdvantage } from "./material"
import { trackPieces } from "./pieces"

const advantage = (fen: string) => materialAdvantage(trackPieces(new Chess(fen)))

describe("materialAdvantage", () => {
  test("level at the start", () => {
    expect(materialAdvantage(trackPieces(new Chess()))).toEqual({
      w: { pieces: [], points: 0 },
      b: { pieces: [], points: 0 },
    })
  })

  test("a side up a knight leads by 3", () => {
    const result = advantage("rnbqkb1r/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1")
    expect(result.w).toEqual({ pieces: ["n"], points: 3 })
    expect(result.b).toEqual({ pieces: [], points: 0 })
  })

  test("a rook for a bishop and pawn: both show what they took, only the net lead gets points", () => {
    const result = advantage("rn1qkbnr/1ppppppp/8/8/8/8/PPPPPPPP/1NBQKBNR w Kkq - 0 1")
    expect(result.b).toEqual({ pieces: ["r"], points: 1 })
    expect(result.w).toEqual({ pieces: ["b", "p"], points: 0 })
  })

  test("a promoted queen counts", () => {
    const result = advantage("QQ2k3/8/8/8/8/8/8/4K3 w - - 0 1")
    expect(result.w).toEqual({ pieces: ["q", "q"], points: 18 })
  })
})
