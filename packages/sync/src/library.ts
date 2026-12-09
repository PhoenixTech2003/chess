import { api } from "@chess/backend/api"
import type { AttemptRow, GameRow, ReviewRow } from "@chess/backend/model"
import {
  type DailyStreak,
  dailyStreak,
  type GameInfo,
  type GameReview,
  missesFrom,
  type Puzzle,
  type PuzzleStats,
  puzzleStats,
  puzzlesFromGames,
} from "@chess/game"
import { batch, type Observable, observable, observe, syncState, when } from "@legendapp/state"
import type { PersistOptions } from "@legendapp/state/sync"
import { syncedCrud } from "@legendapp/state/sync-plugins/crud"
import type { ConvexClient } from "convex/browser"
import type { FunctionReference } from "convex/server"
import type { AuthState } from "./auth"

export type { AttemptRow, GameRow, ReviewRow }

/** Where each app keeps its copy: IndexedDB on desktop, SQLite on phones. */
export type LibraryPersist = {
  games: PersistOptions
  attempts: PersistOptions
  review: (gameId: string) => PersistOptions
}

type Page<T> = { page: T[]; isDone: boolean; continueCursor: string }
type SinceQuery<T> = FunctionReference<
  "query",
  "public",
  { since: number; paginationOpts: { numItems: number; cursor: string | null } },
  Page<T>
>

const PAGE = 200
const RETRY = { infinite: true, backoff: "exponential", maxDelay: 60 } as const

/**
 * The person's games, reviews and puzzle attempts. Everything is saved on the device first and
 * works offline; when signed in, changes go up to Convex and other devices' changes come down.
 */
export function createLibrary(options: {
  /** Null when the app has no Convex deployment: everything stays on this device. */
  client: ConvexClient | null
  auth$: Observable<AuthState>
  persist: LibraryPersist
  newId: () => string
}) {
  const { client, auth$, persist, newId } = options
  // Nothing reaches Convex until it has accepted the person's token.
  const online = () => !!client && auth$.connected.get()
  // Rows the server has never seen go up before anything comes down: a first pull is taken as the
  // whole list, and would otherwise drop what's only on this device.
  const uploaded$ = observable(false)
  const pulling = () => online() && uploaded$.get()
  const convex = () => {
    if (!client) throw new Error("Sync isn’t set up.")
    return client
  }

  /** Every row changed since `since`, a page at a time. */
  async function changedSince<T>(query: SinceQuery<T>, since: number): Promise<T[]> {
    const rows: T[] = []
    let cursor: string | null = null
    for (;;) {
      const result: Page<T> = await convex().query(query, {
        since,
        paginationOpts: { numItems: PAGE, cursor },
      })
      rows.push(...result.page)
      if (result.isDone) return rows
      cursor = result.continueCursor
    }
  }

  // Devices watch one tiny query and fetch changed rows when its numbers move.
  const watch = (table: "games" | "attempts") => (params: { refresh: () => void }) => {
    if (!client) return
    let seen: number | undefined
    return client.onUpdate(api.sync.version, {}, (version) => {
      if (version && version[table] !== seen) {
        seen = version[table]
        params.refresh()
      }
    })
  }

  const shared = {
    waitFor: pulling,
    waitForSet: online,
    fieldUpdatedAt: "updatedAt",
    fieldDeleted: "deleted",
    retry: RETRY,
  } as const

  // The server answers a save with its time (and drops a game another device already added).
  const saveGame = async (game: GameRow) => ({
    ...game,
    ...(await convex().mutation(api.games.upsert, game)),
  })
  const saveAttempt = async (attempt: AttemptRow) => ({
    ...attempt,
    ...(await convex().mutation(api.attempts.upsert, attempt)),
  })
  const saveReview = async (review: ReviewRow) => ({
    ...review,
    ...(await convex().mutation(api.reviews.upsert, review)),
  })

  const games$ = observable<Record<string, GameRow>>(
    syncedCrud<GameRow>({
      ...shared,
      list: ({ lastSync }) => changedSince(api.games.since, lastSync ?? 0),
      create: saveGame,
      update: (game) => saveGame(game as GameRow),
      subscribe: watch("games"),
      changesSince: "last-sync",
      generateId: newId,
      persist: { ...persist.games, retrySync: true },
    }),
  )

  const attempts$ = observable<Record<string, AttemptRow>>(
    syncedCrud<AttemptRow>({
      ...shared,
      list: ({ lastSync }) => changedSince(api.attempts.since, lastSync ?? 0),
      create: saveAttempt,
      update: (attempt) => saveAttempt(attempt as AttemptRow),
      subscribe: watch("attempts"),
      changesSince: "last-sync",
      generateId: newId,
      persist: { ...persist.attempts, retrySync: true },
    }),
  )

  // Reviews are the big rows, so each loads on its own, when its game is opened.
  const reviews$ = observable<Record<string, ReviewRow | null>>((gameId: string) =>
    syncedCrud<ReviewRow>({
      ...shared,
      get: () => convex().query(api.reviews.get, { id: gameId }),
      create: saveReview,
      update: (review) => saveReview(review as ReviewRow),
      persist: { ...persist.review(gameId), retrySync: true },
    }),
  )

  // Synced observables start on first read; start these now so their local copies load.
  games$.peek()
  attempts$.peek()

  /**
   * Sends up rows the server has never seen (no `updatedAt`): what was saved before signing in,
   * or before sync was set up. Their server copies come back through the normal pull.
   */
  async function uploadUnsynced() {
    for (const game of Object.values(games$.peek() ?? {})) {
      if (!game || game.updatedAt !== undefined || game.deleted) continue
      await convex().mutation(api.games.upsert, game)
      if (game.accuracy === null) continue
      // A reviewed game's review is in its own store: load it, then send it if it's new too.
      const review$ = reviews$[game.id]
      if (!review$) continue
      review$.peek()
      await when(syncState(review$).isPersistLoaded)
      const review = review$.peek()
      if (review && review.updatedAt === undefined && !review.deleted) {
        await convex().mutation(api.reviews.upsert, review)
      }
    }
    for (const attempt of Object.values(attempts$.peek() ?? {})) {
      if (!attempt || attempt.updatedAt !== undefined || attempt.deleted) continue
      await convex().mutation(api.attempts.upsert, attempt)
    }
  }

  let uploading = false
  let retry: ReturnType<typeof setTimeout> | undefined
  observe(() => {
    if (!online()) {
      uploaded$.set(false)
      return
    }
    const ready =
      syncState(games$).isPersistLoaded.get() && syncState(attempts$).isPersistLoaded.get()
    if (!ready || uploading || uploaded$.peek()) return
    const run = () => {
      uploading = true
      uploadUnsynced()
        .then(() => uploaded$.set(true))
        .catch((error: unknown) => {
          // Pulls stay paused until this works, so local rows are never dropped; try again soon.
          console.warn("Couldn’t upload the local library yet", error)
          clearTimeout(retry)
          retry = setTimeout(() => online() && !uploaded$.peek() && run(), 15_000)
        })
        .finally(() => {
          uploading = false
        })
    }
    run()
  })

  const liveGames = (): GameRow[] =>
    Object.values(games$.get() ?? {})
      .filter((game): game is GameRow => !!game && !game.deleted)
      .sort((a, b) => b.playedAt - a.playedAt || b.id.localeCompare(a.id))

  const liveAttempts = (): AttemptRow[] =>
    Object.values(attempts$.get() ?? {}).filter(
      (attempt): attempt is AttemptRow => !!attempt && !attempt.deleted,
    )

  /** The same puzzle at the same moment is one attempt, whatever its id. */
  const attemptKey = (attempt: Pick<AttemptRow, "puzzle" | "at">) =>
    `${attempt.puzzle}@${attempt.at}`

  // An earlier import could add an attempt twice under new ids. Keep the lowest id of each, so
  // every device deletes the same copies, and let the deletes sync.
  observe(() => {
    if (!syncState(attempts$).isPersistLoaded.get()) return
    const kept = new Set<string>()
    const extra = liveAttempts()
      .sort((a, b) => a.id.localeCompare(b.id))
      .filter((attempt) => {
        const key = attemptKey(attempt)
        if (!kept.has(key)) {
          kept.add(key)
          return false
        }
        return true
      })
    if (extra.length === 0) return
    batch(() => {
      for (const attempt of extra) attempts$[attempt.id]?.deleted.set(true)
    })
  })

  const busy = (state: ReturnType<typeof syncState>) =>
    !!state.isGetting.get() || !!state.isSetting.get() || (state.numPendingSets.get() ?? 0) > 0

  return {
    games$,
    attempts$,
    reviews$,

    /** For the badge. Tracks changes when read inside an observer. */
    syncStatus(): SyncStatus {
      if (!online()) return "offline"
      if (!uploaded$.get() || busy(syncState(games$)) || busy(syncState(attempts$))) {
        return "syncing"
      }
      return "synced"
    },

    /** The person's games, newest first. Tracks changes when read inside an observer. */
    games: liveGames,

    game: (id: string): GameRow | null => {
      const game = games$[id]?.get()
      return game && !game.deleted ? game : null
    },

    /** Adds games, skipping any already in the library; returns the new games' ids. */
    addGames(infos: readonly GameInfo[]): { added: string[]; skipped: number } {
      const known = new Set(liveGames().map((game) => game.sourceKey))
      const added: string[] = []
      batch(() => {
        for (const info of infos) {
          if (known.has(info.sourceKey)) continue
          known.add(info.sourceKey)
          const id = newId()
          games$[id]?.set({ ...info, id, accuracy: null, misses: null, deleted: false })
          added.push(id)
        }
      })
      return { added, skipped: infos.length - added.length }
    },

    deleteGame(id: string) {
      games$[id]?.delete()
    },

    /** The game's saved review, loading it from Convex when this device doesn't have it. */
    review(id: string): GameReview | null {
      const row = reviews$[id]?.get()
      if (!row || row.deleted) return null
      try {
        return JSON.parse(row.data) as GameReview
      } catch {
        return null
      }
    },

    /** Saves a review and the accuracy and mistakes the games list and puzzles need. */
    saveReview(id: string, review: GameReview) {
      const game = games$[id]?.peek()
      if (!game) return
      batch(() => {
        reviews$[id]?.set({ id, data: JSON.stringify(review), deleted: false })
        games$[id]?.assign({
          accuracy: game.player ? review.accuracy[game.player] : null,
          misses: missesFrom(review, game.player),
        })
      })
    },

    /** Puzzles from the mistakes in the person's reviewed games. */
    ownPuzzles: (): Puzzle[] => puzzlesFromGames(liveGames()),

    recordAttempt(puzzle: Puzzle, solved: boolean) {
      const id = newId()
      attempts$[id]?.set({
        id,
        puzzle: puzzle.id,
        source: puzzle.source,
        solved,
        rating: puzzle.rating,
        at: Date.now(),
        deleted: false,
      })
    },

    /** Adds puzzle attempts kept elsewhere, like the games.db of earlier desktop versions. */
    addAttempts(list: readonly Omit<AttemptRow, "id" | "updatedAt" | "deleted">[]) {
      const known = new Set(liveAttempts().map(attemptKey))
      batch(() => {
        for (const attempt of list) {
          if (known.has(attemptKey(attempt))) continue
          known.add(attemptKey(attempt))
          const id = newId()
          attempts$[id]?.set({ ...attempt, id, deleted: false })
        }
      })
    },

    puzzleStats: (): PuzzleStats => puzzleStats(liveAttempts()),

    /**
     * Days in a row with a game the person played (any source, as long as they had a side) and
     * with a puzzle solved. It's worked out from their own library, so it follows them between
     * devices once they're signed in.
     */
    streaks: (): { games: DailyStreak; puzzles: DailyStreak } => ({
      games: dailyStreak(
        liveGames()
          .filter((game) => game.player !== null)
          .map((game) => game.playedAt),
      ),
      puzzles: dailyStreak(
        liveAttempts()
          .filter((attempt) => attempt.solved)
          .map((attempt) => attempt.at),
      ),
    }),
  }
}

export type Library = ReturnType<typeof createLibrary>

/** What the sync badge says: everything's up to date, changes are moving, or it's not connected. */
export type SyncStatus = "synced" | "syncing" | "offline"
