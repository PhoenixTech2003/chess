import { availableParallelism } from "node:os"
import { type OpenTransport, UciEngine } from "@chess/engine"
import {
  buildReview,
  type GameReview,
  type PositionAnalysis,
  type ReviewMode,
  readPgn,
} from "@chess/game"

type ReviewSettings = {
  enginePath: string
  threads: number
  hashMb: number
  reviewMode: ReviewMode
}
type Progress = { done: number; total: number; preview?: GameReview }

const FAST_NODES = 20_000
const BALANCED_NODES = 80_000
const CRITICAL_NODES = 350_000
const DEEP_NODES = 1_200_000

function budgets(preview: GameReview, mode: "balanced" | "deep") {
  const nodes = Array<number>(preview.evals.length).fill(
    mode === "deep" ? DEEP_NODES : BALANCED_NODES,
  )
  if (mode === "balanced") {
    // Recheck both sides of a possible swing so the loss compares equally deep searches.
    preview.moves.forEach((move, i) => {
      if (move.lossCp >= 50 || /[+#=]/.test(move.san)) {
        nodes[i] = CRITICAL_NODES
        nodes[i + 1] = CRITICAL_NODES
      }
    })
  }
  return nodes
}

export function createReviewer(transport: (path: string) => OpenTransport) {
  const cache = new Map<string, PositionAnalysis>()
  let active: UciEngine[] | null = null

  function stop() {
    for (const engine of active ?? []) engine.quit()
    active = null
  }

  async function review(
    pgn: string,
    { enginePath, threads, hashMb, reviewMode }: ReviewSettings,
    onProgress: (progress: Progress) => void,
  ): Promise<GameReview | null> {
    stop()
    const parsed = readPgn(pgn)
    if (!parsed) return null
    const moves = parsed.chess.history({ verbose: true })
    const lans = moves.map((move) => move.lan)
    const total = moves.length + 1
    const positions: PositionAnalysis[] = []
    const engines: UciEngine[] = []
    active = engines

    async function search(budget: number[], final: boolean) {
      const pending: { ply: number; nodes: number; key: string }[] = []
      // Include the full move history for repetition and the search limit for mode changes.
      budget.forEach((nodes, ply) => {
        const key = `${enginePath}:${nodes}:${lans.slice(0, ply).join(" ")}`
        const cached = cache.get(key)
        if (cached) positions[ply] = cached
        else pending.push({ ply, nodes, key })
      })
      if (!pending.length || active !== engines) return
      let done = total - pending.length
      if (final && done) onProgress({ done, total })
      if (!engines.length) {
        const count = Math.max(
          1,
          Math.min(threads, availableParallelism() - 1, 4, final ? pending.length : total),
        )
        for (let i = 0; i < count; i++) engines.push(new UciEngine(transport(enginePath)))
        await Promise.all(
          engines.map(async (engine) => {
            await engine.start()
            await engine.configure({
              elo: null,
              threads: 1,
              hashMb: Math.max(1, Math.min(64, Math.floor(hashMb / count))),
            })
          }),
        )
      }
      await Promise.all(
        engines.map(async (engine) => {
          while (active === engines) {
            const task = pending.pop()
            if (!task) return
            const { ply, nodes, key } = task
            const analysis = await engine.analyse({
              start: "startpos",
              moves: lans.slice(0, ply),
              nodes,
            })
            if (active !== engines) return
            positions[ply] = analysis
            cache.set(key, analysis)
            if (cache.size > 1000) {
              const oldest = cache.keys().next().value
              if (oldest !== undefined) cache.delete(oldest)
            }
            if (final) onProgress({ done: ++done, total })
          }
        }),
      )
    }

    try {
      onProgress({ done: 0, total })
      await search(Array<number>(total).fill(FAST_NODES), reviewMode === "fast")
      if (active !== engines) return null
      const preview = buildReview(moves, positions)
      if (reviewMode === "fast") return { ...preview, mode: reviewMode }
      onProgress({ done: 0, total, preview })
      await search(budgets(preview, reviewMode), true)
      return active === engines ? { ...buildReview(moves, positions), mode: reviewMode } : null
    } catch (error) {
      if (active !== engines) return null
      throw error
    } finally {
      if (active === engines) stop()
    }
  }

  return { review, stop }
}
