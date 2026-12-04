import type { Move } from "chess.js"

/** Stockfish's score for the side to move: centipawns, or moves to mate (negative when the side
 * to move is the one that gets mated). */
export type Score = { cp: number } | { mate: number }

export type MoveRating = "best" | "good" | "pointless" | "mistake" | "blunder"

export type IrisMood =
  | "neutral"
  | "thinking"
  | "impressed"
  | "smug"
  | "unimpressed"
  | "disappointed"
  | "alarmed"
  | "asleep"

/** How the game stands for the player, in words Iris can use without naming a move. */
export type Standing = "winning" | "better" | "equal" | "worse" | "losing"

const MATE = 10_000
// Past a rook or so up, "winning by more" isn't worth a comment, so scores are capped there.
const CAP = 1000

export function scoreToCp(score: Score): number {
  if ("cp" in score) return score.cp
  return score.mate > 0 ? MATE - score.mate : -MATE - score.mate
}

const capped = (cp: number) => Math.max(-CAP, Math.min(CAP, cp))

export type MoveReview = {
  rating: MoveRating
  /** Centipawns the move gave away against Stockfish's best, never below 0. */
  lossCp: number
}

/**
 * Rates a move from Stockfish's scores before it (for the side that moved) and after it (for the
 * opponent, who is then to move).
 */
export function reviewMove(input: {
  move: Pick<Move, "lan" | "captured" | "promotion" | "san">
  best: string | null
  before: Score
  after: Score
}): MoveReview {
  const lossCp = Math.max(0, capped(scoreToCp(input.before)) - capped(-scoreToCp(input.after)))
  if (input.move.lan === input.best || lossCp <= 10) return { rating: "best", lossCp }
  if (lossCp < 50) return { rating: "good", lossCp }
  if (lossCp >= 300) return { rating: "blunder", lossCp }
  if (lossCp >= 150) return { rating: "mistake", lossCp }
  // A small loss from a quiet move reads as a wasted tempo; with a capture or check it's a
  // plain mistake.
  return { rating: isQuiet(input.move) ? "pointless" : "mistake", lossCp }
}

function isQuiet(move: Pick<Move, "captured" | "promotion" | "san">): boolean {
  return !move.captured && !move.promotion && !/[+#]/.test(move.san) && !move.san.startsWith("O-O")
}

/** The player's standing after a move, from the opponent's score (the side then to move). */
export function standingFor(opponentScore: Score): Standing {
  const cp = -scoreToCp(opponentScore)
  if (cp >= 300) return "winning"
  if (cp >= 80) return "better"
  if (cp > -80) return "equal"
  if (cp > -300) return "worse"
  return "losing"
}

/** Iris's face for one of the player's moves. */
export function moodForPlayerMove(
  rating: MoveRating,
  move: Pick<Move, "captured" | "san">,
): IrisMood {
  switch (rating) {
    case "best":
      // Every quiet best move would be too much praise; a best capture or check feels like a find.
      return move.captured || /[+#]/.test(move.san) ? "impressed" : "neutral"
    case "good":
      return "neutral"
    case "pointless":
      return "unimpressed"
    case "mistake":
      return "disappointed"
    case "blunder":
      return "alarmed"
  }
}

/** Whether Iris speaks up about one of the player's moves. */
export function worthComment(rating: MoveRating, mood: IrisMood): boolean {
  return rating !== "good" && (rating !== "best" || mood === "impressed")
}

/** Stockfish gave the player a real chance: Iris looks smug. */
export function engineSlipped(review: MoveReview): boolean {
  return review.rating === "mistake" || review.rating === "blunder"
}

/** The short mark drawn on the board beside a move. */
export const RATING_MARK: Record<MoveRating, string | null> = {
  best: "!",
  good: null,
  pointless: "?!",
  mistake: "?",
  blunder: "??",
}
