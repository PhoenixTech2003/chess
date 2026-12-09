import type { Analysis } from "@chess/engine"
import {
  buildReview,
  type GameInfo,
  type GameReview,
  gameFromPgn,
  type PositionAnalysis,
  REVIEW_DEPTH,
  readChessCom,
  readPgn,
  splitPgn,
} from "@chess/game"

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

/** Has Stockfish look at every position of a game, through `analyse`. */
export async function reviewPgn(
  pgn: string,
  onProgress: (done: number, total: number) => void,
  analysePosition: (moves: readonly string[], depth: number) => Promise<Analysis>,
): Promise<GameReview | null> {
  const parsed = readPgn(pgn)
  if (!parsed) return null
  const moves = parsed.chess.history({ verbose: true })
  const positions: PositionAnalysis[] = []
  for (let i = 0; i <= moves.length; i++) {
    onProgress(i, moves.length + 1)
    positions.push(
      await analysePosition(
        moves.slice(0, i).map((move) => move.lan),
        REVIEW_DEPTH,
      ),
    )
  }
  return buildReview(moves, positions)
}
