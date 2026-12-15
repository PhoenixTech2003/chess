import { expect, test } from "bun:test"
import type { OpenTransport } from "@chess/engine"
import type { GameReview } from "@chess/game"
import { createReviewer } from "./review"

const settings = { enginePath: "test", threads: 4, hashMb: 128, reviewMode: "balanced" } as const
const pgn = "1. e4 e5 2. Nf3 Nc6 *"

// Score encodes both ply and node budget so out-of-order results and preview leaks are visible.
function fixture(failAtPly?: number) {
  let running = 0
  let started = 0
  const searches: { ply: number; nodes: number }[] = []
  const open: OpenTransport = ({ onLine, onExit }) => {
    running++
    started++
    let ply = 0
    return {
      write(line) {
        if (line === "uci") onLine("uciok")
        if (line === "isready") onLine("readyok")
        if (line.startsWith("position ")) ply = line.split(" moves ")[1]?.split(" ").length ?? 0
        if (line.startsWith("go nodes ")) {
          const nodes = Number(line.split(" ")[2])
          searches.push({ ply, nodes })
          if (ply === failAtPly && nodes > 20_000) {
            running--
            onExit(new Error("search failed"))
            return
          }
          setTimeout(() => {
            onLine(`info score cp ${nodes / 10_000 + ply} pv e2e4`)
            onLine("bestmove e2e4")
          }, ply)
        }
        if (line === "quit") {
          running--
          onExit(new Error("stopped"))
        }
      },
      close() {},
    }
  }
  return { searches, ...createReviewer(() => open), running: () => running, started: () => started }
}

test("preview is separate, full scores stay in game order and finished positions are reused", async () => {
  const reviewer = fixture()
  const previews: GameReview[] = []
  const progress: number[] = []
  const result = await reviewer.review(pgn, settings, ({ preview, done }) => {
    if (preview) previews.push(preview)
    else progress.push(done)
  })
  expect(previews).toHaveLength(1)
  expect(previews[0]?.moves).toHaveLength(4)
  expect(previews[0]?.evals).not.toEqual(result?.evals)
  const score = 8
  expect(result?.evals).toEqual([score, -score - 1, score + 2, -score - 3, score + 4])
  expect(progress).toEqual([0, 1, 2, 3, 4, 5])
  expect(reviewer.running()).toBe(0)
  const started = reviewer.started()
  expect(started).toBeLessThanOrEqual(settings.threads)
  expect(await reviewer.review(pgn, settings, () => {})).toEqual(result)
  expect(reviewer.started()).toBe(started)
})

test("stopping a review keeps only fully searched positions and closes every engine", async () => {
  const reviewer = fixture()
  const interrupted = await reviewer.review(pgn, settings, ({ done }) => {
    if (done === 1) reviewer.stop()
  })
  expect(interrupted).toBeNull()
  expect(reviewer.running()).toBe(0)
  const updates: number[] = []
  const result = await reviewer.review(pgn, settings, ({ done }) => updates.push(done))
  expect(updates).toContain(1)
  expect(reviewer.searches.filter((s) => s.nodes === 20_000)).toHaveLength(5)
  expect(result?.evals).toHaveLength(5)
  expect(reviewer.running()).toBe(0)
})

test("a failed engine shuts down its peers and reports the error", async () => {
  const reviewer = fixture(2)
  await expect(reviewer.review(pgn, settings, () => {})).rejects.toThrow("search failed")
  expect(reviewer.running()).toBe(0)
})

test("Fast uses one pass. Balanced rechecks both sides of a check. Deep examines every position", async () => {
  const reviewer = fixture()
  const checked = "1. e4 d5 2. Bb5+ c6 *"
  const fast = await reviewer.review(checked, { ...settings, reviewMode: "fast" }, ({ preview }) =>
    expect(preview).toBeUndefined(),
  )
  expect(fast?.mode).toBe("fast")
  expect(reviewer.searches.map((s) => s.nodes)).toEqual(Array(5).fill(20_000))
  reviewer.searches.length = 0
  const balanced = await reviewer.review(checked, settings, () => {})
  expect(balanced?.mode).toBe("balanced")
  expect(reviewer.searches.sort((a, b) => a.ply - b.ply).map((s) => s.nodes)).toEqual([
    80_000, 80_000, 350_000, 350_000, 80_000,
  ])
  reviewer.searches.length = 0
  const deep = await reviewer.review(checked, { ...settings, reviewMode: "deep" }, () => {})
  expect(deep?.mode).toBe("deep")
  expect(reviewer.searches.map((s) => s.nodes)).toEqual(Array(5).fill(1_200_000))
})

test("changing the mode while searching cancels the previous job", async () => {
  const reviewer = fixture()
  const first = reviewer.review(pgn, { ...settings, reviewMode: "deep" }, () => {})
  const second = reviewer.review(pgn, { ...settings, reviewMode: "fast" }, () => {})
  expect(await first).toBeNull()
  expect((await second)?.mode).toBe("fast")
  expect(reviewer.running()).toBe(0)
})
