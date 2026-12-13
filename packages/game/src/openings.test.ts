import { expect, test } from "bun:test"
import { OPENINGS } from "./analysis"
import { openingPosition } from "./openings"

for (const [value, label] of OPENINGS) {
  test(`${label} (${value})`, () => {
    const position = openingPosition(value)
    expect(position?.chess.isGameOver()).toBe(false)
    expect(position?.chess.history().join(" ")).toBe(value)
    for (const { square, type, color } of position?.pieces ?? [])
      expect(position?.chess.get(square)).toEqual({ type, color })
  })
}

test("rejects illegal, null and post-game moves", () => {
  for (const line of ["e5", "--", "e4 e5 Qh5 Nc6 Bc4 Nf6 Qxf7# a6"])
    expect(openingPosition(line)).toBeNull()
})

test("custom positions keep en passant rights, captured pieces and castling history", () => {
  const position = openingPosition("e4 a6 e5 d5")
  expect(position?.chess.moves()).toContain("exd6")
  const after = openingPosition("e4 a6 e5 d5 exd6")
  expect(after?.pieces.find((piece) => piece.id === "bp-d7")).toBeUndefined()
  const castled = openingPosition("e4 e5 Nf3 Nc6 Bc4 Nf6 O-O")
  expect(castled?.pieces.find((piece) => piece.id === "wr-h1")?.square).toBe("f1")
  expect(castled?.history[6]?.find((piece) => piece.id === "wr-h1")?.square).toBe("h1")
})
