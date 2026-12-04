import { Chess, type Color, type Move, type PieceSymbol, type Square } from "chess.js"
import { type Score, scoreToCp } from "./review"

/** What Stockfish saw in a position: its score for the side to move and its expected line. */
export type Line = { score: Score; pv: readonly string[] }

/**
 * Iris's explanation of a mistake, from most hidden to most open. Every word comes from the
 * position and Stockfish's line, never from the language model, so nothing in it can be invented.
 */
export type Explanation = {
  /** The kind of idea to look for, naming no piece. */
  idea: string
  /** Which piece to look at. */
  piece: string
  /** The better move and what it does. */
  answer: string
  /** What went wrong with the move played, when it's clear. */
  why: string | null
}

const NAME: Record<PieceSymbol, string> = {
  p: "pawn",
  n: "knight",
  b: "bishop",
  r: "rook",
  q: "queen",
  k: "king",
}
const VALUE: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }
const other = (color: Color): Color => (color === "w" ? "b" : "w")
const capital = (text: string) => `${text[0]?.toUpperCase() ?? ""}${text.slice(1)}`

function material(chess: Chess, color: Color): number {
  let total = 0
  for (const row of chess.board()) {
    for (const piece of row) if (piece?.color === color) total += VALUE[piece.type]
  }
  return total
}

/** Plays `uci` moves on a copy of the position, stopping at the first one that isn't legal. */
function play(fen: string, uci: readonly string[]): { chess: Chess; moves: Move[] } {
  const chess = new Chess(fen)
  const moves: Move[] = []
  for (const move of uci) {
    try {
      moves.push(
        chess.move({ from: move.slice(0, 2), to: move.slice(2, 4), promotion: move[4] ?? "q" }),
      )
    } catch {
      break
    }
  }
  return { chess, moves }
}

/** How much material `color` gains over the first plies of a line (pawns, roughly). */
function swing(fen: string, pv: readonly string[], color: Color): number {
  const start = new Chess(fen)
  const before = material(start, color) - material(start, other(color))
  const { chess } = play(fen, pv.slice(0, 8))
  return material(chess, color) - material(chess, other(color)) - before
}

function wonText(gain: number): string {
  if (gain >= 9) return "a queen’s worth"
  if (gain >= 5) return "a rook"
  if (gain >= 3) return "a piece"
  if (gain >= 2) return "two pawns"
  return "a pawn"
}

/** The pieces of theirs the piece on `square` attacks that are worth attacking. */
function targets(chess: Chess, square: Square, mine: Color): PieceSymbol[] {
  const mover = chess.get(square)
  if (!mover) return []
  const hit: PieceSymbol[] = []
  for (const row of chess.board()) {
    for (const piece of row) {
      if (!piece || piece.color === mine) continue
      if (!chess.attackers(piece.square, mine).includes(square)) continue
      const defended = chess.attackers(piece.square, other(mine)).length > 0
      if (piece.type === "k" || VALUE[piece.type] > VALUE[mover.type] || !defended)
        hit.push(piece.type)
    }
  }
  return hit
}

function moveWords(move: Move): string {
  if (move.san.startsWith("O-O")) return "castling"
  const piece = NAME[move.piece]
  const action = move.captured ? `${piece} takes on ${move.to}` : `${piece} to ${move.to}`
  return move.promotion ? `${action}, becoming a ${NAME[move.promotion]}` : action
}

const list = (items: string[]) =>
  items.length <= 1 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`

/**
 * Explains a mistake: `fen` is the position before it, `played` the move made (UCI), `best` what
 * Stockfish saw before it, and `reply` what it saw after it (the opponent then to move).
 */
export function explainMistake(input: {
  fen: string
  played: string
  best: Line
  reply: Line | null
}): Explanation | null {
  const { fen, played, best, reply } = input
  const found = describeBest(fen, best, reply)
  if (!found) return null
  return {
    idea: found.idea,
    piece: found.piece,
    answer: found.answer,
    why: whyWrong({ fen, played, reply, missedMate: found.mate, missedGain: found.gain }),
  }
}

/** Explains the best move in a position, for a hint while solving a puzzle. */
export function explainBest(fen: string, best: Line): Omit<Explanation, "why"> | null {
  const found = describeBest(fen, best, null)
  return found && { idea: found.idea, piece: found.piece, answer: found.answer }
}

function describeBest(fen: string, best: Line, reply: Line | null) {
  const first = best.pv[0]
  if (!first) return null
  const { chess, moves } = play(fen, [first])
  const move = moves[0]
  if (!move) return null
  const me = move.color

  const mates = chess.isCheckmate()
  const mateIn = "mate" in best.score && best.score.mate > 0 ? best.score.mate : null
  const gain = swing(fen, best.pv, me)
  const hit = targets(chess, move.to, me)
  const check = move.san.includes("+")

  const reasons: string[] = []
  if (mates) reasons.push("it’s checkmate")
  else if (mateIn) reasons.push(`it forces mate in ${mateIn}`)
  if (!mates && move.captured) reasons.push(`it takes their ${NAME[move.captured]}`)
  if (!mates && hit.length >= 2) {
    reasons.push(`it attacks their ${list([...new Set(hit)].map((type) => NAME[type]))} at once`)
  } else if (!mates && check) reasons.push("it comes with check")
  if (move.promotion) reasons.push("it makes a new queen")
  if (move.san.startsWith("O-O")) reasons.push("it gets your king safe")
  if (!mates && !mateIn && gain >= 1) reasons.push(`Stockfish has you winning ${wonText(gain)}`)
  if (!reasons.length) {
    const after = reply ? -scoreToCp(reply.score) : null
    const better = after === null ? null : (scoreToCp(best.score) - after) / 100
    reasons.push(
      better !== null && better >= 0.5
        ? `Stockfish rates it about ${better.toFixed(1)} pawns better than what you played`
        : "it puts that piece where it does more",
    )
  }

  let idea = "There’s a better square for one of your pieces."
  if (mates || mateIn) idea = "There’s a checkmate here. Look at their king."
  else if (move.captured && gain >= 1) idea = "Something of theirs is there for the taking."
  else if (hit.length >= 2) idea = "One of your pieces can hit two things at once."
  else if (check) idea = "Start with a check."
  else if (move.promotion) idea = "One of your pawns is closer to the end than you think."
  else if (move.san.startsWith("O-O")) idea = "Think about your king’s safety first."

  return {
    idea,
    piece: move.san.startsWith("O-O")
      ? "Look at your king and rook."
      : `Look at your ${NAME[move.piece]} on ${move.from}.`,
    answer: `${capital(moveWords(move))} (${move.san}): ${list(reasons)}.`,
    mate: mates || !!mateIn,
    gain,
  }
}

function whyWrong(input: {
  fen: string
  played: string
  reply: Line | null
  missedMate: boolean
  missedGain: number
}): string | null {
  const { fen, played, reply } = input
  const after = play(fen, [played])
  const playedMove = after.moves[0]
  if (playedMove && reply) {
    const theirs = other(playedMove.color)
    if ("mate" in reply.score && reply.score.mate > 0) {
      return `Your move lets them checkmate you in ${reply.score.mate}.`
    }
    const answer = play(after.chess.fen(), reply.pv.slice(0, 1)).moves[0]
    const lost = swing(after.chess.fen(), reply.pv, theirs)
    if (answer?.captured && lost >= 1) {
      return `Your move lets them take your ${NAME[answer.captured]}.`
    }
    if (lost >= 1) return `Your move lets them win ${wonText(lost)}.`
  }
  // A missed mate or win is already in the answer; otherwise name the reply the move allowed.
  if (input.missedMate || input.missedGain >= 1 || !playedMove || !reply) return null
  const answer = play(after.chess.fen(), reply.pv.slice(0, 1)).moves[0]
  return answer
    ? `After your move, their best answer is ${moveWords(answer)} (${answer.san}).`
    : null
}
