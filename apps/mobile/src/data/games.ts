import { gameFromPgn, readChessCom } from "@chess/game"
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

export {
  type GameResult,
  gameTitle,
  opponentOf,
  RESULT_TEXT,
  resultFor,
  resultText,
  shortDate,
} from "@chess/game"
