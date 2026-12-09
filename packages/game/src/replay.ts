import { Chess, type Color, type Move, type Square } from "chess.js"
import type { GameReview } from "./analysis"
import { readPgn } from "./analysis"
import type { CoachTag } from "./iris"
import { applyTrackedMove, type TrackedPiece, trackPieces } from "./pieces"
import type { IrisMood, MoveRating } from "./review"

export type Frame = { pieces: TrackedPiece[]; move: Move | null; check: Square | null }

/** Every position of a game, so stepping through it is instant. */
export function framesOf(pgn: string): Frame[] {
  const parsed = readPgn(pgn)
  if (!parsed) return []
  const replay = new Chess()
  let pieces = trackPieces(replay)
  const frames: Frame[] = [{ pieces, move: null, check: null }]
  for (const move of parsed.chess.history({ verbose: true })) {
    replay.move(move.san)
    pieces = applyTrackedMove(pieces, move)
    const king = replay.inCheck()
      ? (pieces.find((piece) => piece.type === "k" && piece.color === replay.turn())?.square ??
        null)
      : null
    frames.push({ pieces, move, check: king })
  }
  return frames
}

export const RATING_TEXT: Record<MoveRating, string> = {
  best: "Best move",
  good: "Good move",
  pointless: "Pointless",
  mistake: "Mistake",
  blunder: "Blunder",
}

/** A rating's colour on the board and in move lists. */
export const RATING_COLORS: Record<MoveRating, string> = {
  best: "#5fae84",
  good: "#9aa5b8",
  pointless: "#8792a8",
  mistake: "#d9a441",
  blunder: "#e36a5c",
}

export const RATING_TONE = {
  best: "good",
  good: "good",
  pointless: "muted",
  mistake: "warn",
  blunder: "bad",
} as const satisfies Record<MoveRating, CoachTag["tone"]>

/** White's score in words: "White +1.2", "Black mates", "Even". */
export function evalText(cp: number): string {
  if (Math.abs(cp) >= 9000) return cp > 0 ? "White mates" : "Black mates"
  const pawns = (cp / 100).toFixed(1)
  return cp > 0 ? `White +${pawns}` : cp < 0 ? `Black +${(-cp / 100).toFixed(1)}` : "Even"
}

/** Stockfish's better move for a reviewed ply, when the move played wasn't good. */
export function betterMove(
  review: GameReview | null,
  ply: number,
): { from: Square; to: Square } | null {
  const move = review?.moves[ply - 1]
  return move?.best && move.rating !== "best" && move.rating !== "good"
    ? { from: move.best.slice(0, 2) as Square, to: move.best.slice(2, 4) as Square }
    : null
}

/** The plies of the player's mistakes and blunders, in order. */
export function mistakePlies(review: GameReview | null, player: Color): number[] {
  return (review?.moves ?? []).flatMap((move, index) =>
    move.color === player && (move.rating === "mistake" || move.rating === "blunder")
      ? [index + 1]
      : [],
  )
}

/** What Iris says about a move in a reviewed game. */
export function reviewLine(
  review: GameReview,
  ply: number,
  player: Color,
  nextKey = "Next mistake",
): { mood: IrisMood; tag: CoachTag | null; line: string } {
  const move = review.moves[ply - 1]
  if (!move) {
    return {
      mood: "neutral",
      tag: null,
      line: `You played at *${Math.round(review.accuracy[player])}%* this game. ${nextKey} and I’ll show you where it went.`,
    }
  }
  const mine = move.color === player
  const tag = { text: RATING_TEXT[move.rating], tone: RATING_TONE[move.rating] }
  if (move.rating === "best" || move.rating === "good") {
    return {
      mood: mine ? "impressed" : "neutral",
      tag,
      line: mine ? "That’s the one. Nicely done." : "Fair move from them.",
    }
  }
  if (!mine) return { mood: "smug", tag, line: "They slipped here. Did you catch it?" }
  return {
    mood: move.rating === "blunder" ? "alarmed" : "disappointed",
    tag,
    line: "Mmm, there was better. It’s in gold.",
  }
}
