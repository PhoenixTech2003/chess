import { describe, expect, test } from "bun:test"
import { Chess } from "chess.js"
import { applyTrackedMove, trackPieces } from "./pieces"

function play(fen: string | undefined, sans: string[]) {
  const chess = new Chess(fen)
  let pieces = trackPieces(chess)
  for (const san of sans) pieces = applyTrackedMove(pieces, chess.move(san))
  return { chess, pieces }
}

function at(pieces: ReturnType<typeof trackPieces>, square: string) {
  return pieces.find((piece) => piece.square === square)
}

function expectInSync(chess: Chess, pieces: ReturnType<typeof trackPieces>) {
  const expected = trackPieces(chess).map(({ square, color, type }) => `${square}${color}${type}`)
  const actual = pieces.map(({ square, color, type }) => `${square}${color}${type}`)
  expect(actual.sort()).toEqual(expected.sort())
}

describe("applyTrackedMove", () => {
  test("a piece keeps its id as it moves", () => {
    const { pieces } = play(undefined, ["Nf3"])
    expect(at(pieces, "f3")?.id).toBe("wn-g1")
  })

  test("a capture removes the captured piece", () => {
    const { chess, pieces } = play(undefined, ["e4", "d5", "exd5"])
    expect(pieces).toHaveLength(31)
    expect(at(pieces, "d5")?.id).toBe("wp-e2")
    expectInSync(chess, pieces)
  })

  test("kingside castling moves the rook with the king", () => {
    const { chess, pieces } = play(undefined, ["e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5", "O-O"])
    expect(at(pieces, "g1")?.id).toBe("wk-e1")
    expect(at(pieces, "f1")?.id).toBe("wr-h1")
    expectInSync(chess, pieces)
  })

  test("queenside castling for black moves the a8 rook to d8", () => {
    const { chess, pieces } = play("r3k3/8/8/8/8/8/8/4K3 b q - 0 1", ["O-O-O"])
    expect(at(pieces, "c8")?.id).toBe("bk-e8")
    expect(at(pieces, "d8")?.id).toBe("br-a8")
    expectInSync(chess, pieces)
  })

  test("en passant removes the pawn beside the landing square", () => {
    const { chess, pieces } = play(undefined, ["e4", "a6", "e5", "d5", "exd6"])
    expect(at(pieces, "d5")).toBeUndefined()
    expect(at(pieces, "d6")?.id).toBe("wp-e2")
    expectInSync(chess, pieces)
  })

  test("a promoted pawn keeps its id and becomes the new piece", () => {
    const { chess, pieces } = play("8/P7/8/8/8/8/8/k6K w - - 0 1", ["a8=Q"])
    expect(at(pieces, "a8")).toMatchObject({ id: "wp-a7", type: "q" })
    expectInSync(chess, pieces)
  })

  test("promotion with a capture removes the captured piece", () => {
    const { chess, pieces } = play("1r6/P7/8/8/8/8/8/k6K w - - 0 1", ["axb8=N"])
    expect(at(pieces, "b8")).toMatchObject({ id: "wp-a7", type: "n", color: "w" })
    expectInSync(chess, pieces)
  })
})
