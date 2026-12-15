import { Chess, type Color, type Move } from "chess.js"
import { type MoveRating, reviewMove, type Score, scoreToCp } from "./review"

/** Stockfish's verdict on one position: its best move and the score for the side to move. */
export type PositionAnalysis = { bestMove: string | null; score: Score }

export type ReviewedMove = {
  san: string
  lan: string
  color: Color
  rating: MoveRating
  lossCp: number
  /** Stockfish's preferred move in the position before, in UCI notation. */
  best: string | null
}

export const REVIEW_MODES = ["fast", "balanced", "deep"] as const
export type ReviewMode = (typeof REVIEW_MODES)[number]

export type GameReview = {
  mode?: ReviewMode
  /** White's score in centipawns, for the start and after every move. */
  evals: number[]
  moves: ReviewedMove[]
  /** Each side's game accuracy, 0 to 100, averaged the way Lichess does (see `gameAccuracy`). */
  accuracy: { w: number; b: number }
}

/** Search depth for the mobile engine. */
export const REVIEW_DEPTH = 18

/** White's chance of winning, 0 to 100, from its score: the curve chess.com and Lichess use. */
export function winPercent(cp: number): number {
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1)
}

/** How much of the winning chance a move kept, 0 to 100. */
export function moveAccuracy(winBefore: number, winAfter: number): number {
  const lost = Math.max(0, winBefore - winAfter)
  return Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * lost) - 3.1669))
}

const mean = (values: readonly number[]) =>
  values.reduce((sum, value) => sum + value, 0) / values.length

const standardDeviation = (values: readonly number[]) => {
  const average = mean(values)
  return Math.sqrt(mean(values.map((value) => (value - average) ** 2)))
}

/**
 * Each side's game accuracy from White's winning chance before every move and at the end,
 * following Lichess: each move is weighted by how volatile the game was around it (the standard
 * deviation of the winning chance in a sliding window), and the weighted mean is averaged with
 * the harmonic mean, so a few big mistakes pull the score down more than a plain average would.
 */
export function gameAccuracy(whiteWin: readonly number[]): { w: number; b: number } {
  const moves = whiteWin.length - 1
  const size = Math.max(2, Math.min(8, Math.floor(moves / 10)))
  const windows = [
    ...Array.from({ length: Math.min(size - 2, moves) }, () => whiteWin.slice(0, size)),
    ...Array.from({ length: Math.max(0, whiteWin.length - size + 1) }, (_, i) =>
      whiteWin.slice(i, i + size),
    ),
  ]
  const scored: Record<Color, { accuracy: number; weight: number }[]> = { w: [], b: [] }
  for (let i = 0; i < moves; i++) {
    const color: Color = i % 2 === 0 ? "w" : "b"
    const own = (win: number) => (color === "w" ? win : 100 - win)
    scored[color].push({
      accuracy: moveAccuracy(own(whiteWin[i] ?? 50), own(whiteWin[i + 1] ?? 50)),
      weight: Math.max(0.5, Math.min(12, standardDeviation(windows[i] ?? whiteWin))),
    })
  }
  const side = (list: { accuracy: number; weight: number }[]) => {
    if (!list.length) return 0
    const weighted =
      list.reduce((sum, move) => sum + move.accuracy * move.weight, 0) /
      list.reduce((sum, move) => sum + move.weight, 0)
    // A move at 0% makes the harmonic mean 0, as on Lichess.
    const harmonic = list.length / list.reduce((sum, move) => sum + 1 / move.accuracy, 0)
    return Math.round((weighted + harmonic) / 2)
  }
  return { w: side(scored.w), b: side(scored.b) }
}

const whiteCp = (score: Score, turn: Color) => (turn === "w" ? 1 : -1) * scoreToCp(score)

/**
 * Builds a game's review from Stockfish's analysis of every position: `positions[i]` is the
 * position before move `i`, and the last one is the final position.
 */
export function buildReview(
  moves: readonly Move[],
  positions: readonly PositionAnalysis[],
): GameReview {
  if (positions.length !== moves.length + 1) throw new Error("Need one analysis per position")
  const evals = positions.map((position, i) => whiteCp(position.score, i % 2 === 0 ? "w" : "b"))
  const reviewed = moves.map((move, i) => {
    const before = positions[i] as PositionAnalysis
    const after = positions[i + 1] as PositionAnalysis
    const review = reviewMove({
      move,
      best: before.bestMove,
      before: before.score,
      after: after.score,
    })
    return {
      san: move.san,
      lan: move.lan,
      color: move.color,
      rating: review.rating,
      lossCp: review.lossCp,
      best: before.bestMove,
    }
  })
  return { evals, moves: reviewed, accuracy: gameAccuracy(evals.map(winPercent)) }
}

/** Splits a PGN file holding many games into one PGN per game. */
export function splitPgn(text: string): string[] {
  return text
    .replace(/^﻿/, "")
    .split(/\r?\n\s*\r?\n(?=\s*\[)/)
    .map((game) => game.trim())
    .filter((game) => /\d\.\s*\S/.test(game) || /^\[/.test(game))
}

/** A game read from PGN, or null when it can't be played from the normal starting position. */
export function readPgn(pgn: string): { chess: Chess; headers: Record<string, string> } | null {
  const chess = new Chess()
  try {
    chess.loadPgn(pgn)
  } catch {
    return null
  }
  const headers = chess.getHeaders()
  if (headers.FEN || headers.SetUp === "1" || chess.history().length === 0) return null
  return { chess, headers }
}

// Common openings by their first moves; the longest match names the game.
export const OPENINGS: readonly [string, string][] = [
  ["e4 e5 Nf3 Nc6 Bb5", "Ruy Lopez"],
  ["e4 e5 Nf3 Nc6 Bc4 Bc5", "Italian Game"],
  ["e4 e5 Nf3 Nc6 Bc4 Nf6", "Two Knights Defence"],
  ["e4 e5 Nf3 Nc6 Bc4", "Italian Game"],
  ["e4 e5 Nf3 Nc6 d4", "Scotch Game"],
  ["e4 e5 Nf3 Nc6 Nc3 Nf6", "Four Knights Game"],
  ["e4 e5 Nf3 Nc6", "King’s Knight Opening"],
  ["e4 e5 Nf3 Nf6", "Petrov Defence"],
  ["e4 e5 Nf3 d6", "Philidor Defence"],
  ["e4 e5 Nf3", "King’s Knight Opening"],
  ["e4 e5 f4", "King’s Gambit"],
  ["e4 e5 Nc3", "Vienna Game"],
  ["e4 e5 Bc4", "Bishop’s Opening"],
  ["e4 e5 Qh5", "Wayward Queen Attack"],
  ["e4 e5", "King’s Pawn Game"],
  ["e4 c5 Nf3 d6", "Sicilian Defence"],
  ["e4 c5 Nc3", "Closed Sicilian"],
  ["e4 c5 c3", "Alapin Sicilian"],
  ["e4 c5", "Sicilian Defence"],
  ["e4 e6", "French Defence"],
  ["e4 c6", "Caro-Kann Defence"],
  ["e4 d5", "Scandinavian Defence"],
  ["e4 Nf6", "Alekhine Defence"],
  ["e4 d6", "Pirc Defence"],
  ["e4 g6", "Modern Defence"],
  ["e4", "King’s Pawn Opening"],
  ["d4 d5 c4 e6", "Queen’s Gambit Declined"],
  ["d4 d5 c4 dxc4", "Queen’s Gambit Accepted"],
  ["d4 d5 c4 c6", "Slav Defence"],
  ["d4 d5 c4", "Queen’s Gambit"],
  ["d4 d5 Bf4", "London System"],
  ["d4 Nf6 Bf4", "London System"],
  ["d4 d5 Nf3 Nf6 Bf4", "London System"],
  ["d4 Nf6 c4 g6 Nc3 Bg7", "King’s Indian Defence"],
  ["d4 Nf6 c4 g6 Nc3 d5", "Grünfeld Defence"],
  ["d4 Nf6 c4 e6 Nc3 Bb4", "Nimzo-Indian Defence"],
  ["d4 Nf6 c4 e6 Nf3 b6", "Queen’s Indian Defence"],
  ["d4 Nf6 c4 c5", "Benoni Defence"],
  ["d4 Nf6 c4", "Indian Defence"],
  ["d4 f5", "Dutch Defence"],
  ["d4 d5", "Queen’s Pawn Game"],
  ["d4", "Queen’s Pawn Opening"],
  ["c4", "English Opening"],
  ["Nf3", "Réti Opening"],
  ["f4", "Bird’s Opening"],
  ["b3", "Larsen’s Opening"],
  ["g3", "King’s Fianchetto Opening"],
]

/** The opening's name from the game's first moves, or null when it's not a common one. */
export function openingName(sans: readonly string[]): string | null {
  const line = sans.slice(0, 8).join(" ")
  let best: [string, string] | null = null
  for (const opening of OPENINGS) {
    const [moves] = opening
    if (
      (line === moves || line.startsWith(`${moves} `)) &&
      (!best || moves.length > best[0].length)
    ) {
      best = opening
    }
  }
  return best?.[1] ?? null
}

/** The opening family named by a chess.com ECOUrl header, like
 * ".../openings/Queens-Gambit-Declined-Exchange-Variation...10.cxd5" → "Queen’s Gambit Declined". */
export function openingFromUrl(url: string | undefined): string | null {
  const slug = url?.split("/openings/")[1]?.split(/\.\.\.|-\d/)[0]
  if (!slug) return null
  const words = slug.split("-")
  const end = words.findIndex((word) => /^(Defense|Opening|Gambit|Game|Attack|System)$/.test(word))
  const name = end >= 0 ? words.slice(0, end + 1) : words.slice(0, 4)
  const next = words[end + 1]
  if (end >= 0 && (next === "Declined" || next === "Accepted")) name.push(next)
  return name.join(" ").replace(/\b(King|Queen|Bishop)s\b/g, "$1’s") || null
}
