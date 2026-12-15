/**
 * Iris's in-game reactions from Gemma, with the board facts, on real moves. Each line is shown
 * with what she was told, so it can be checked by hand. Needs Stockfish on PATH and litert-lm
 * serving on port 9379:  bun packages/node/scripts/iris-eval.ts [gemma4-e2b]
 */
import { createOpenAICompatible } from "@ai-sdk/openai-compatible"
import { UciEngine } from "@chess/engine"
import { processTransport } from "@chess/engine/node"
import {
  cleanIrisLine,
  type IrisEvent,
  irisBoard,
  irisGemmaRequest,
  irisStarts,
  type MoveRating,
  type Standing,
} from "@chess/game"
import { streamText } from "ai"
import { Chess } from "chess.js"

const CASES: {
  name: string
  fen: string
  san: string
  mover: IrisEvent["mover"]
  rating: MoveRating
  standing: Standing
}[] = [
  {
    name: "hangs the knight",
    fen: "r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4",
    san: "Nxe5",
    mover: "player",
    rating: "mistake",
    standing: "worse",
  },
  {
    name: "finds mate",
    fen: "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4",
    san: "Qxf7#",
    mover: "player",
    rating: "best",
    standing: "winning",
  },
  {
    name: "misses mate",
    fen: "6k1/5ppp/8/8/8/8/5PPP/1R4K1 w - - 0 1",
    san: "Kf1",
    mover: "player",
    rating: "blunder",
    standing: "winning",
  },
  {
    name: "queen blunder",
    fen: "rnbqkbnr/ppp2ppp/8/3pp3/4P3/5Q2/PPPP1PPP/RNB1KBNR w KQkq - 0 3",
    san: "Qf5",
    mover: "player",
    rating: "blunder",
    standing: "losing",
  },
  {
    name: "opponent drops a piece",
    fen: "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2",
    san: "Nd4",
    mover: "engine",
    rating: "mistake",
    standing: "better",
  },
  {
    name: "fork",
    fen: "r3k3/8/8/8/8/2N5/8/4K3 w - - 0 1",
    san: "Nd5",
    mover: "player",
    rating: "pointless",
    standing: "better",
  },
  {
    name: "good endgame push",
    fen: "8/5k2/8/3P4/8/8/5K2/8 w - - 0 1",
    san: "d6",
    mover: "player",
    rating: "best",
    standing: "winning",
  },
]

const model = createOpenAICompatible({ name: "litert-lm", baseURL: "http://127.0.0.1:9379/v1" })(
  process.argv[2] ?? "gemma4-e2b",
)
const engine = new UciEngine(processTransport(process.env.STOCKFISH ?? "stockfish"))
await engine.start()
await engine.configure({ elo: null, threads: 2, hashMb: 64 })

let refused = 0
let total = 0
for (const test of CASES) {
  const chess = new Chess(test.fen)
  const move = chess.move(test.san)
  const before = await engine.analyse({ start: test.fen, moves: [], movetimeMs: 400 })
  const after = await engine.analyse({ start: move.after, moves: [], movetimeMs: 400 })
  const arrow = test.rating === "mistake" || test.rating === "blunder"
  const event: IrisEvent = {
    mover: test.mover,
    rating: test.rating,
    standing: test.standing,
    arrow: arrow && test.mover === "player",
    mark: test.mover === "player",
    phase: "middlegame",
    streak: 0,
    board: irisBoard({
      move,
      best: arrow && test.mover === "player" ? before.bestMove : null,
      reply: after.bestMove,
    }),
  }
  console.log(`\n=== ${test.name}: ${test.san} (${test.rating})`)
  console.log(`    best ${event.board?.best ?? "-"}, their reply ${event.board?.reply ?? "-"}`)
  for (const start of irisStarts(event).slice(0, 3)) {
    const request = irisGemmaRequest(event, start)
    const started = Date.now()
    let raw = ""
    for await (const delta of streamText({
      model,
      system: request.system,
      prompt: request.prompt,
      maxOutputTokens: request.maxOutputTokens,
      maxRetries: 0,
    }).textStream) {
      raw += delta
    }
    const line = cleanIrisLine(raw, event.arrow, request.profile, request.pieces)
    total++
    if (!line) refused++
    const seconds = ((Date.now() - started) / 1000).toFixed(1)
    console.log(
      line ? `  ✓ ${line}  (${seconds}s)` : `  ✗ ${raw.trim().replace(/\s+/g, " ")}  (${seconds}s)`,
    )
  }
}
console.log(`\n${refused} of ${total} lines refused (a refused line falls back to a written one)`)
engine.quit()
