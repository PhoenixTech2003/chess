import { type Infer, v } from "convex/values"

/**
 * The rows the apps sync. Each table has a client-made `id` (a UUID, so rows can be created
 * offline), `updatedAt` (set by the server on every write, for "changes since") and `deleted`
 * (deletes are soft, so other devices hear about them).
 */
const synced = {
  id: v.string(),
  updatedAt: v.optional(v.number()),
  deleted: v.optional(v.boolean()),
}

export const side = v.union(v.literal("w"), v.literal("b"))

/** A move where the player went wrong, kept on the game so "your puzzles" need no review. */
export const miss = v.object({
  /** Index of the move in the game, from 0. */
  ply: v.number(),
  rating: v.union(v.literal("mistake"), v.literal("blunder")),
  /** Stockfish's move in the position before, in UCI notation. */
  best: v.string(),
})

export const gameFields = {
  ...synced,
  /** Duplicate imports share this: the chess.com URL, or a hash of the players and moves. */
  sourceKey: v.string(),
  source: v.union(v.literal("here"), v.literal("pgn"), v.literal("chesscom")),
  pgn: v.string(),
  white: v.string(),
  black: v.string(),
  player: v.union(side, v.null()),
  result: v.string(),
  opening: v.union(v.string(), v.null()),
  moves: v.number(),
  playedAt: v.number(),
  accuracy: v.union(v.number(), v.null()),
  misses: v.union(v.array(miss), v.null()),
}

export const reviewFields = {
  ...synced,
  /** The `GameReview` from @chess/game, as JSON. The row's id is the game's id. */
  data: v.string(),
}

export const attemptFields = {
  ...synced,
  puzzle: v.string(),
  source: v.string(),
  solved: v.boolean(),
  rating: v.union(v.number(), v.null()),
  at: v.number(),
}

export const gameRow = v.object(gameFields)
export const reviewRow = v.object(reviewFields)
export const attemptRow = v.object(attemptFields)

export type GameRow = Infer<typeof gameRow>
export type ReviewRow = Infer<typeof reviewRow>
export type AttemptRow = Infer<typeof attemptRow>
export type Miss = Infer<typeof miss>
