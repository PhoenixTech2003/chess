import type { GameEngine } from "@chess/core"
import { UciEngine } from "@chess/engine"
import {
  buildReview,
  type GameReview,
  type PositionAnalysis,
  REVIEW_DEPTH,
  readPgn,
} from "@chess/game"
import { webTransport } from "./host"

// Phones get one thread and a small hash: the lite engine is still far stronger than anyone.
const OPTIONS = { threads: 1, hashMb: 16 }

/** An engine started on first use, and again if the WebView lost it. */
function lazyEngine(setup?: (engine: UciEngine) => Promise<void>) {
  let engine: UciEngine | null = null
  return {
    async get(): Promise<UciEngine> {
      if (engine?.running) return engine
      engine = new UciEngine(webTransport, 30_000)
      await engine.start()
      await setup?.(engine)
      return engine
    },
    current: () => engine,
  }
}

const player = lazyEngine()
const analyst = lazyEngine((engine) => engine.configure({ elo: null, ...OPTIONS }))

/** The engine games are played against. */
export const playEngine: GameEngine = {
  async newGame(elo) {
    const engine = await player.get()
    await engine.configure({ elo, ...OPTIONS })
    await engine.newGame()
  },
  async bestMove(request) {
    const engine = await player.get()
    return engine.bestMove({ start: "startpos", ...request })
  },
  stop: () => player.current()?.stopSearch(),
}

/** Has Stockfish look at every position of a game; `onProgress` hears each one. */
export async function reviewPgn(
  pgn: string,
  onProgress: (done: number, total: number) => void,
  cancelled: () => boolean,
): Promise<GameReview | null> {
  const parsed = readPgn(pgn)
  if (!parsed) return null
  const engine = await analyst.get()
  const moves = parsed.chess.history({ verbose: true })
  const positions: PositionAnalysis[] = []
  for (let i = 0; i <= moves.length; i++) {
    if (cancelled()) return null
    onProgress(i, moves.length + 1)
    const result = await engine.analyse({
      start: "startpos",
      moves: moves.slice(0, i).map((move) => move.lan),
      depth: REVIEW_DEPTH,
    })
    positions.push(result)
  }
  return buildReview(moves, positions)
}

const analyses = new Map<string, PositionAnalysis>()
let queue: Promise<unknown> = Promise.resolve()

/** Stockfish's quick look (250 ms) at a position, for Iris. One at a time, remembered. */
export function analysePosition(moves: readonly string[]): Promise<PositionAnalysis> {
  const key = moves.join(" ")
  const cached = analyses.get(key)
  if (cached) return Promise.resolve(cached)
  const job = queue.then(async () => {
    const again = analyses.get(key)
    if (again) return again
    const engine = await analyst.get()
    const result = await engine.analyse({ start: "startpos", moves, movetimeMs: 250 })
    analyses.set(key, result)
    if (analyses.size > 300) {
      const oldest = analyses.keys().next().value
      if (oldest !== undefined) analyses.delete(oldest)
    }
    return result
  })
  queue = job.catch(() => undefined)
  return job
}
