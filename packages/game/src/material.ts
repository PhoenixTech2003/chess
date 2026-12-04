import type { Color, PieceSymbol } from "chess.js"

export const PIECE_VALUES: Record<Exclude<PieceSymbol, "k">, number> = {
  q: 9,
  r: 5,
  b: 3,
  n: 3,
  p: 1,
}

const ORDER = ["q", "r", "b", "n", "p"] as const

export type Advantage = {
  /** The opponent's pieces this side has more of, most valuable first. */
  pieces: Exclude<PieceSymbol, "k">[]
  /** Points ahead by piece values (pawn 1, knight and bishop 3, rook 5, queen 9), or 0. */
  points: number
}

/** What each side is up, counted from the pieces left on the board, so promotions count too. */
export function materialAdvantage(
  pieces: readonly { color: Color; type: PieceSymbol }[],
): Record<Color, Advantage> {
  const count = { w: { q: 0, r: 0, b: 0, n: 0, p: 0 }, b: { q: 0, r: 0, b: 0, n: 0, p: 0 } }
  for (const piece of pieces) if (piece.type !== "k") count[piece.color][piece.type]++

  const result: Record<Color, Advantage> = {
    w: { pieces: [], points: 0 },
    b: { pieces: [], points: 0 },
  }
  let score = 0
  for (const type of ORDER) {
    const diff = count.w[type] - count.b[type]
    score += diff * PIECE_VALUES[type]
    const leader = diff > 0 ? result.w : result.b
    for (let i = 0; i < Math.abs(diff); i++) leader.pieces.push(type)
  }
  if (score > 0) result.w.points = score
  if (score < 0) result.b.points = -score
  return result
}
