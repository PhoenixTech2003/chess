import type { Color, PieceSymbol } from "chess.js"

export const PIECE_VALUES: Record<Exclude<PieceSymbol, "k">, number> = {
  q: 9,
  r: 5,
  b: 3,
  n: 3,
  p: 1,
}

const ORDER = ["q", "r", "b", "n", "p"] as const
const START = { q: 1, r: 2, b: 2, n: 2, p: 8 }

export type Advantage = {
  /** The opponent's pieces this side has captured, most valuable first. */
  captured: Exclude<PieceSymbol, "k">[]
  /** Points ahead by piece values (pawn 1, knight and bishop 3, rook 5, queen 9), or 0. */
  points: number
}

/** What each side has captured and how far ahead it is, from the pieces left on the board. */
export function materialAdvantage(
  pieces: readonly { color: Color; type: PieceSymbol }[],
): Record<Color, Advantage> {
  const count = { w: { q: 0, r: 0, b: 0, n: 0, p: 0 }, b: { q: 0, r: 0, b: 0, n: 0, p: 0 } }
  for (const piece of pieces) if (piece.type !== "k") count[piece.color][piece.type]++

  const result: Record<Color, Advantage> = {
    w: { captured: [], points: 0 },
    b: { captured: [], points: 0 },
  }
  let score = 0
  for (const type of ORDER) score += (count.w[type] - count.b[type]) * PIECE_VALUES[type]

  for (const color of ["w", "b"] as const) {
    const left = count[color]
    // A piece beyond the starting number is a promoted pawn, not a pawn that was captured.
    const promoted = ORDER.reduce((n, type) => n + Math.max(0, left[type] - START[type]), 0)
    const taker = result[color === "w" ? "b" : "w"]
    for (const type of ORDER) {
      const lost = START[type] - left[type] - (type === "p" ? promoted : 0)
      for (let i = 0; i < lost; i++) taker.captured.push(type)
    }
  }
  if (score > 0) result.w.points = score
  if (score < 0) result.b.points = -score
  return result
}

export type CapturedGroup = [type: Exclude<PieceSymbol, "k">, count: number]

/** Captured pieces as one entry per type with its count, most valuable first. */
export function groupCaptured(captured: Advantage["captured"]): CapturedGroup[] {
  const counts = new Map<Exclude<PieceSymbol, "k">, number>()
  for (const piece of captured) counts.set(piece, (counts.get(piece) ?? 0) + 1)
  return [...counts]
}

const NAMES = { q: "queen", r: "rook", b: "bishop", n: "knight", p: "pawn" }

/** "Captured 1 queen, 3 pawns", for screen readers. */
export function describeCaptured(groups: CapturedGroup[]): string {
  return `Captured ${groups.map(([type, n]) => `${n} ${NAMES[type]}${n === 1 ? "" : "s"}`).join(", ")}`
}

/** Outline glyphs, drawn in the text colour so they read on any background. */
export const CAPTURED_GLYPHS = {
  q: "♕︎",
  r: "♖︎",
  b: "♗︎",
  n: "♘︎",
  p: "♙︎",
}
