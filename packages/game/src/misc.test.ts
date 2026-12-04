import { describe, expect, test } from "bun:test"
import { Chess } from "chess.js"
import { formatClock, parseTimeControl } from "./clock"
import { boardOutcome } from "./outcome"
import { clampElo, isFullStrength, strengthLabel } from "./presets"
import { parseUciMove } from "./uci"

describe("presets", () => {
  test("labels a rating by the preset at or below it", () => {
    expect(strengthLabel(1320)).toBe("Novice")
    expect(strengthLabel(1950)).toBe("Strong club")
    expect(strengthLabel(3190)).toBe("Full strength")
  })
  test("clamps to Stockfish's UCI_Elo range", () => {
    expect(clampElo(800)).toBe(1320)
    expect(clampElo(4000)).toBe(3190)
    expect(isFullStrength(3190)).toBe(true)
  })
})

describe("clock", () => {
  test("parses time controls", () => {
    expect(parseTimeControl("Untimed")).toBeNull()
    expect(parseTimeControl("15+10")).toMatchObject({ initialMs: 900_000, incrementMs: 10_000 })
  })
  test("formats the clock, with tenths under ten seconds", () => {
    expect(formatClock(462_000)).toBe("7:42")
    expect(formatClock(9_450)).toBe("9.4")
    expect(formatClock(-5)).toBe("0.0")
  })
})

describe("uci moves", () => {
  test("parses ordinary moves, castling and promotion", () => {
    expect(parseUciMove("e2e4")).toEqual({ from: "e2", to: "e4" })
    expect(parseUciMove("e1g1")).toEqual({ from: "e1", to: "g1" })
    expect(parseUciMove("e7e8q")).toEqual({ from: "e7", to: "e8", promotion: "q" })
    expect(() => parseUciMove("(none)")).toThrow()
  })
  test("chess.js accepts Stockfish's castling notation", () => {
    const chess = new Chess("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1")
    expect(chess.move(parseUciMove("e1g1")).isKingsideCastle()).toBe(true)
  })
})

describe("outcome", () => {
  test("checkmate names the winner", () => {
    const chess = new Chess()
    for (const san of ["f3", "e5", "g4", "Qh4#"]) chess.move(san)
    expect(boardOutcome(chess)).toEqual({ kind: "checkmate", winner: "b" })
  })
  test("stalemate is a draw", () => {
    expect(boardOutcome(new Chess("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1"))).toEqual({
      kind: "stalemate",
      winner: null,
    })
  })
})
