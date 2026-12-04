import { gameFromPgn, readChessCom } from "@chess/game"
import type { GameRow } from "@chess/sync"
import { library } from "./library"
import { settings$ } from "./settings"

/** Brings in someone's chess.com games; `months` limits how far back. */
export async function importChessCom(
  username: string,
  months: number | null,
  onProgress: (text: string) => void,
): Promise<{ added: number; skipped: number }> {
  let added = 0
  let skipped = 0
  await readChessCom(
    username,
    months,
    (month, done, total) => {
      onProgress(`${month.label}, ${done} of ${total}`)
      const infos = month.games.flatMap(
        (game) =>
          gameFromPgn({
            pgn: game.pgn,
            source: "chesscom",
            key: game.key,
            me: username,
            playedAt: game.playedAt,
          }) ?? [],
      )
      const result = library.addGames(infos)
      added += result.added.length
      skipped += result.skipped + month.games.length - infos.length
    },
    { "user-agent": "Chess phone app" },
  )
  settings$.chessComUser.set(username.trim())
  return { added, skipped }
}

export type GameResult = "won" | "lost" | "drawn" | "unknown"

/** How the game went for the person, from its result and the side they played. */
export function resultFor(game: GameRow): GameResult {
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

export function opponentOf(game: GameRow): string {
  if (game.player === "w") return game.black
  if (game.player === "b") return game.white
  return `${game.white} vs ${game.black}`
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
