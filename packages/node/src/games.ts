import { type GameInfo, gameFromPgn, readChessCom, splitPgn } from "@chess/game"

/** Reads the games in a PGN file's text; `me` tells which side the person played. */
export function gamesFromPgnText(
  text: string,
  me?: string,
): { games: GameInfo[]; skipped: number } {
  const pgns = splitPgn(text)
  const games = pgns.flatMap((pgn) => gameFromPgn({ pgn, source: "pgn", me }) ?? [])
  return { games, skipped: pgns.length - games.length }
}

/** Someone's public chess.com games, newest month first; `onProgress` hears each month. */
export async function gamesFromChessCom(
  username: string,
  months: number | null,
  onProgress: (done: number, total: number, month: string) => void,
  userAgent = "Chess app",
): Promise<{ games: GameInfo[]; skipped: number }> {
  const games: GameInfo[] = []
  let skipped = 0
  onProgress(0, 0, "")
  await readChessCom(
    username,
    months,
    (month, done, total) => {
      onProgress(done, total, month.label)
      for (const game of month.games) {
        const info = gameFromPgn({
          pgn: game.pgn,
          source: "chesscom",
          key: game.key,
          me: username,
          playedAt: game.playedAt,
        })
        if (info) games.push(info)
        else skipped++
      }
    },
    { "user-agent": userAgent },
  )
  return { games, skipped }
}
