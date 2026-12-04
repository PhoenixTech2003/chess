import type { Chess, Color } from "chess.js"

export type Outcome =
  | { kind: "checkmate"; winner: Color }
  | { kind: "timeout"; winner: Color }
  | { kind: "resignation"; winner: Color }
  | { kind: "stalemate" | "repetition" | "fifty-moves" | "insufficient-material"; winner: null }

export function boardOutcome(chess: Chess): Outcome | null {
  if (chess.isCheckmate()) return { kind: "checkmate", winner: chess.turn() === "w" ? "b" : "w" }
  if (chess.isStalemate()) return { kind: "stalemate", winner: null }
  if (chess.isInsufficientMaterial()) return { kind: "insufficient-material", winner: null }
  if (chess.isThreefoldRepetition()) return { kind: "repetition", winner: null }
  if (chess.isDrawByFiftyMoves()) return { kind: "fifty-moves", winner: null }
  return null
}

export function outcomeTitle(outcome: Outcome): string {
  switch (outcome.kind) {
    case "checkmate":
      return "Checkmate"
    case "timeout":
      return "Out of time"
    case "resignation":
      return "Resigned"
    case "stalemate":
      return "Stalemate"
    case "repetition":
      return "Draw by repetition"
    case "fifty-moves":
      return "Draw by the 50-move rule"
    case "insufficient-material":
      return "Draw, not enough material"
  }
}
