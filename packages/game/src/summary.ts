/** The parts of a game the summary helpers read. */
export type GameSummaryFields = {
  player: "w" | "b" | null
  result: string
  white: string
  black: string
}

export type GameResult = "won" | "lost" | "drawn" | "unknown"

/** How the game went for the person, from its result and the side they played. */
export function resultFor(game: GameSummaryFields): GameResult {
  if (game.result === "1/2-1/2") return "drawn"
  if (!game.player || (game.result !== "1-0" && game.result !== "0-1")) return "unknown"
  return (game.result === "1-0") === (game.player === "w") ? "won" : "lost"
}

export const RESULT_TEXT: Record<GameResult, string> = {
  won: "Won",
  lost: "Lost",
  drawn: "Draw",
  unknown: "Unfinished",
}

export function opponentOf(game: GameSummaryFields): string {
  if (game.player === "w") return game.black
  if (game.player === "b") return game.white
  return `${game.white} vs ${game.black}`
}

/** "You vs Rival", or both names for a game you weren't in. */
export function gameTitle(game: GameSummaryFields): string {
  return game.player ? `You vs ${opponentOf(game)}` : opponentOf(game)
}

/** The result in words, from your side when you played; "White won" for others' games. */
export function resultText(game: GameSummaryFields): string {
  const result = resultFor(game)
  if (result !== "unknown") return RESULT_TEXT[result]
  if (game.result === "1-0") return "White won"
  if (game.result === "0-1") return "Black won"
  return RESULT_TEXT.unknown
}

export function shortDate(at: number): string {
  const day = new Date(at)
  const today = new Date()
  const days = Math.round((today.setHours(0, 0, 0, 0) - new Date(at).setHours(0, 0, 0, 0)) / 864e5)
  if (days === 0) return "Today"
  if (days === 1) return "Yesterday"
  return day.toLocaleDateString("en", {
    month: "short",
    day: "numeric",
    year: day.getFullYear() === new Date().getFullYear() ? undefined : "numeric",
  })
}
