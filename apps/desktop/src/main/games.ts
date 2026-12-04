import { existsSync } from "node:fs"
import { join } from "node:path"
import { DatabaseSync } from "node:sqlite"
import {
  buildReview,
  type GameInfo,
  type GameReview,
  gameFromPgn,
  type PositionAnalysis,
  readChessCom,
  readPgn,
  splitPgn,
} from "@chess/game"
import { app } from "electron"
import type { LegacyLibrary } from "../shared/api"
import { analysePosition } from "./coach"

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
    { "user-agent": "Chess desktop app" },
  )
  return { games, skipped }
}

/** Has Stockfish look at every position of a game. */
export async function reviewPgn(
  pgn: string,
  onProgress: (done: number, total: number) => void,
): Promise<GameReview | null> {
  const parsed = readPgn(pgn)
  if (!parsed) return null
  const moves = parsed.chess.history({ verbose: true })
  const positions: PositionAnalysis[] = []
  for (let i = 0; i <= moves.length; i++) {
    onProgress(i, moves.length + 1)
    positions.push(await analysePosition(moves.slice(0, i).map((move) => move.lan)))
  }
  return buildReview(moves, positions)
}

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
