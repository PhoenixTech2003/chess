import { Chess } from "chess.js"
import { readPgn } from "./analysis"
import type { Miss } from "./library"
import type { Score } from "./review"

/** Lichess puzzle themes ("angles"), plus "mix" for any theme. */
export const PUZZLE_THEMES = [
  "mix",
  "mateIn1",
  "mateIn2",
  "mateIn3",
  "mateIn4",
  "mateIn5",
  "backRankMate",
  "smotheredMate",
  "anastasiaMate",
  "arabianMate",
  "bodenMate",
  "hookMate",
  "dovetailMate",
  "doubleBishopMate",
  "fork",
  "pin",
  "skewer",
  "discoveredAttack",
  "doubleCheck",
  "sacrifice",
  "hangingPiece",
  "trappedPiece",
  "capturingDefender",
  "deflection",
  "attraction",
  "clearance",
  "interference",
  "intermezzo",
  "xRayAttack",
  "quietMove",
  "defensiveMove",
  "zugzwang",
  "kingsideAttack",
  "queensideAttack",
  "exposedKing",
  "attackingF2F7",
  "advancedPawn",
  "endgame",
  "rookEndgame",
  "pawnEndgame",
  "bishopEndgame",
  "knightEndgame",
  "queenEndgame",
  "queenRookEndgame",
  "promotion",
  "underPromotion",
  "castling",
  "enPassant",
  "opening",
  "middlegame",
  "oneMove",
  "short",
  "long",
  "veryLong",
  "master",
  "masterVsMaster",
  "superGM",
] as const
export type PuzzleTheme = (typeof PUZZLE_THEMES)[number]
export type PuzzleDifficulty = "easier" | "normal" | "harder"

export type PuzzleStatus = "setting-up" | "solving" | "wrong" | "solved" | "finished" | "showing"

export type Puzzle = {
  id: string
  source: "lichess" | "mine"
  /** The position before the opponent's move that sets the puzzle; that move plays first. */
  startFen: string
  /** Null when the puzzle starts straight from `startFen`. */
  lastMove: string | null
  /** UCI moves: the solver's first, then the replies and the solver's next moves in turn. */
  solution: string[]
  rating: number | null
  themes: string[]
  label: string
  url: string | null
  /** Stockfish's score and line for the first move, when known, for a fuller explanation. */
  line?: { score: Score; pv: string[] }
}

export type PuzzleStats = { solvedToday: number; streak: number; solvedIds: string[] }

type LichessPuzzle = {
  game?: { pgn?: string }
  puzzle?: { id?: string; rating?: number; solution?: string[]; themes?: string[] }
}

const DIFFICULTIES: readonly PuzzleDifficulty[] = ["easier", "normal", "harder"]

/** A puzzle from Lichess's free (CC0) puzzle database, by theme and difficulty. */
export async function lichessPuzzle(
  theme: PuzzleTheme,
  difficulty: PuzzleDifficulty,
  headers: Record<string, string> = {},
): Promise<Puzzle> {
  const angle = (PUZZLE_THEMES as readonly string[]).includes(theme) ? theme : "mix"
  const level = DIFFICULTIES.includes(difficulty) ? difficulty : "normal"
  const response = await fetch(
    `https://lichess.org/api/puzzle/next?angle=${angle}&difficulty=${level}`,
    { headers: { accept: "application/json", ...headers }, signal: AbortSignal.timeout(15_000) },
  )
  if (response.status === 429)
    throw new Error("Lichess wants a short break. Try again in a minute.")
  if (!response.ok) throw new Error(`Lichess answered ${response.status}. Try again later.`)
  const { puzzle, game } = (await response.json()) as LichessPuzzle
  if (!puzzle?.id || !puzzle.solution?.length || !game?.pgn)
    throw new Error("Lichess sent a puzzle we can’t read.")

  // The game's moves end with the opponent's move that sets the puzzle; it plays first on the board.
  const chess = new Chess()
  for (const san of game.pgn.split(/\s+/).filter(Boolean)) chess.move(san)
  const last = chess.undo()
  if (!last) throw new Error("Lichess sent a puzzle we can’t read.")
  return {
    id: `lichess:${puzzle.id}`,
    source: "lichess",
    startFen: chess.fen(),
    lastMove: last.lan,
    solution: puzzle.solution,
    rating: puzzle.rating ?? null,
    themes: puzzle.themes ?? [],
    label: `Lichess puzzle ${puzzle.id}`,
    url: `https://lichess.org/training/${puzzle.id}`,
  }
}

/** The positions where the person went wrong in their reviewed games, with the move they missed. */
export function puzzlesFromGames(
  games: readonly {
    id: string
    pgn: string
    white: string
    black: string
    player: "w" | "b" | null
    misses: readonly Miss[] | null
  }[],
): Puzzle[] {
  const puzzles: Puzzle[] = []
  for (const game of games) {
    if (!game.player || !game.misses?.length) continue
    const parsed = readPgn(game.pgn)
    if (!parsed) continue
    const moves = parsed.chess.history({ verbose: true })
    const opponent = game.player === "w" ? game.black : game.white
    for (const miss of game.misses) {
      const previous = moves[miss.ply - 1]
      if (!previous) continue
      puzzles.push({
        id: `mine:${game.id}:${miss.ply}`,
        source: "mine",
        startFen: previous.before,
        lastMove: previous.lan,
        solution: [miss.best],
        rating: null,
        themes: [miss.rating],
        label: `From your game against ${opponent}, move ${Math.floor(miss.ply / 2) + 1}`,
        url: null,
      })
    }
  }
  return puzzles
}

/** Today's solves, the current run of solves, and every puzzle ever solved. */
export function puzzleStats(
  attempts: readonly { puzzle: string; solved: boolean; at: number }[],
  now = Date.now(),
): PuzzleStats {
  const midnight = new Date(new Date(now).toDateString()).getTime()
  const recent = attempts.slice().sort((a, b) => b.at - a.at)
  const streak = recent.findIndex((attempt) => !attempt.solved)
  return {
    solvedToday: attempts.filter((attempt) => attempt.solved && attempt.at >= midnight).length,
    streak: streak === -1 ? recent.length : streak,
    solvedIds: [...new Set(attempts.filter((a) => a.solved).map((a) => a.puzzle))],
  }
}
