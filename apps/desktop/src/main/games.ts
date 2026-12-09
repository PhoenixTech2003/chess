import { existsSync } from "node:fs"
import { join } from "node:path"
import { DatabaseSync } from "node:sqlite"
import type { GameInfo, GameReview } from "@chess/game"
import { gamesFromChessCom as fromChessCom, reviewPgn as review } from "@chess/node"
import { app } from "electron"
import type { LegacyLibrary } from "../shared/api"
import { analysePosition } from "./coach"

export { gamesFromPgnText } from "@chess/node"

export const gamesFromChessCom = (
  username: string,
  months: number | null,
  onProgress: (done: number, total: number, month: string) => void,
) => fromChessCom(username, months, onProgress, "Chess desktop app")

export const reviewPgn = (pgn: string, onProgress: (done: number, total: number) => void) =>
  review(pgn, onProgress, analysePosition)

type LegacyGame = {
  source: GameInfo["source"]
  source_key: string
  pgn: string
  white: string
  black: string
  player: "w" | "b" | null
  result: string
  opening: string | null
  moves: number
  played_at: number
  review: string | null
}

/**
 * Everything in the games.db earlier versions kept, so the renderer can move it into the synced
 * library once. The file is only read.
 */
export function legacyLibrary(): LegacyLibrary {
  const file = join(app.getPath("userData"), "games.db")
  if (!existsSync(file)) return { games: [], attempts: [] }
  const db = new DatabaseSync(file, { readOnly: true })
  try {
    const games = (db.prepare("select * from games").all() as LegacyGame[]).map((row) => ({
      game: {
        sourceKey: row.source_key,
        source: row.source,
        pgn: row.pgn,
        white: row.white,
        black: row.black,
        player: row.player,
        result: row.result,
        opening: row.opening,
        moves: row.moves,
        playedAt: row.played_at,
      },
      review: row.review ? (JSON.parse(row.review) as GameReview) : null,
    }))
    const attempts = (
      db.prepare("select puzzle, source, solved, rating, at from puzzle_attempts").all() as {
        puzzle: string
        source: string
        solved: number
        rating: number | null
        at: number
      }[]
    ).map((row) => ({ ...row, solved: row.solved === 1 }))
    return { games, attempts }
  } catch {
    return { games: [], attempts: [] }
  } finally {
    db.close()
  }
}
