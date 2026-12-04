import type { GameReview } from "./analysis"
import { openingFromUrl, openingName, readPgn } from "./analysis"

export type GameSource = "here" | "pgn" | "chesscom"

/** A game as the library stores it, before it gets an id. */
export type GameInfo = {
  /** Duplicate imports share this: the chess.com URL, or a hash of the players and moves. */
  sourceKey: string
  source: GameSource
  pgn: string
  white: string
  black: string
  /** The side the person played, when known. */
  player: "w" | "b" | null
  /** "1-0", "0-1", "1/2-1/2" or "*". */
  result: string
  opening: string | null
  /** Half-moves played. */
  moves: number
  playedAt: number
}

/** A move where the player went wrong, kept on the game so "your puzzles" need no review. */
export type Miss = { ply: number; rating: "mistake" | "blunder"; best: string }

/** A short, stable hash (cyrb53) for duplicate detection; not for security. */
export function hashText(text: string): string {
  let h1 = 0xdeadbeef
  let h2 = 0x41c6ce57
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i)
    h1 = Math.imul(h1 ^ ch, 2654435761)
    h2 = Math.imul(h2 ^ ch, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36)
}

/** Parses a PGN date like "2026.12.03", falling back to `fallback`. */
function pgnDate(date: string | undefined, time: string | undefined, fallback: number): number {
  const match = /^(\d{4})\.(\d{2})\.(\d{2})$/.exec(date ?? "")
  if (!match) return fallback
  const at = Date.parse(`${match[1]}-${match[2]}-${match[3]}T${time ?? "12:00:00"}Z`)
  return Number.isNaN(at) ? fallback : at
}

/**
 * Reads one game for the library, or null when it can't be played from the normal starting
 * position. `me` (a username) tells which side the person played.
 */
export function gameFromPgn(input: {
  pgn: string
  source: GameSource
  key?: string
  player?: "w" | "b" | null
  me?: string
  playedAt?: number
}): GameInfo | null {
  const game = readPgn(input.pgn)
  if (!game) return null
  const { chess, headers } = game
  const sans = chess.history()
  const white = headers.White || "White"
  const black = headers.Black || "Black"
  const me = input.me?.trim().toLowerCase()
  const player =
    input.player !== undefined
      ? input.player
      : me && white.toLowerCase() === me
        ? "w"
        : me && black.toLowerCase() === me
          ? "b"
          : white === "You"
            ? "w"
            : black === "You"
              ? "b"
              : null
  return {
    sourceKey: input.key ?? `pgn:${hashText(`${white}|${black}|${sans.join(" ")}`)}`,
    source: input.source,
    pgn: chess.pgn(),
    white,
    black,
    player,
    result: headers.Result || "*",
    opening: headers.Opening || openingFromUrl(headers.ECOUrl) || openingName(sans),
    moves: sans.length,
    playedAt:
      input.playedAt ?? pgnDate(headers.UTCDate ?? headers.Date, headers.UTCTime, Date.now()),
  }
}

/** The moves where `player` went wrong, from a game's review. */
export function missesFrom(review: GameReview, player: "w" | "b" | null): Miss[] | null {
  if (!player) return null
  const misses: Miss[] = []
  review.moves.forEach((move, ply) => {
    if (
      move.color === player &&
      move.best &&
      (move.rating === "mistake" || move.rating === "blunder")
    )
      misses.push({ ply, rating: move.rating, best: move.best })
  })
  return misses
}

type ChessComGame = { url?: string; pgn?: string; rules?: string; end_time?: number }

/** One month of someone's public chess.com games, ready for `gameFromPgn`. */
export type ChessComMonth = {
  label: string
  games: { pgn: string; key: string; playedAt?: number }[]
}

/**
 * Reads someone's public chess.com games, newest month first, handing each month to `onMonth`.
 * `months` limits how far back it goes. Variants are skipped.
 */
export async function readChessCom(
  username: string,
  months: number | null,
  onMonth: (month: ChessComMonth, done: number, total: number) => void | Promise<void>,
  headers: Record<string, string> = {},
): Promise<void> {
  const user = username.trim().toLowerCase()
  if (!/^[a-z0-9_-]{2,40}$/.test(user))
    throw new Error("That doesn’t look like a chess.com username.")
  const get = async (url: string) => {
    const response = await fetch(url, { headers, signal: AbortSignal.timeout(20_000) })
    if (response.status === 404) throw new Error(`chess.com has no player called ${username}.`)
    if (!response.ok) throw new Error(`chess.com answered ${response.status}. Try again later.`)
    return response.json() as Promise<unknown>
  }
  const index = (await get(`https://api.chess.com/pub/player/${user}/games/archives`)) as {
    archives?: string[]
  }
  const archives = (index.archives ?? []).slice().reverse()
  const wanted = months === null ? archives : archives.slice(0, months)
  for (const [i, url] of wanted.entries()) {
    const [year, month] = url.split("/").slice(-2)
    const label = new Date(Number(year), Number(month) - 1).toLocaleString("en", {
      month: "long",
      year: "numeric",
    })
    const { games = [] } = (await get(url)) as { games?: ChessComGame[] }
    await onMonth(
      {
        label,
        games: games.flatMap((game) =>
          game.rules === "chess" && game.pgn && game.url
            ? [
                {
                  pgn: game.pgn,
                  key: game.url,
                  playedAt: game.end_time ? game.end_time * 1000 : undefined,
                },
              ]
            : [],
        ),
      },
      i + 1,
      wanted.length,
    )
  }
}
