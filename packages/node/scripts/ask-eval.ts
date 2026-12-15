/**
 * Asks the coach real questions about real positions and reports how its answers hold up.
 * Needs Stockfish on PATH and litert-lm serving on port 9379 (or DEEPSEEK_API_KEY set):
 *   bun packages/node/scripts/ask-eval.ts [gemma4-e2b|gemma4-e4b|deepseek]
 */
import { createOpenAICompatible } from "@ai-sdk/openai-compatible"
import { UciEngine } from "@chess/engine"
import { processTransport } from "@chess/engine/node"
import { answerChecker, IRIS_DEEPSEEK, splitSentences } from "@chess/game"
import { answerQuestion } from "../src/ask"

const CASES: { name: string; fen: string; played?: string; question: string }[] = [
  {
    name: "mate in one",
    fen: "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4",
    question: "Is there a checkmate here?",
  },
  {
    name: "back rank",
    fen: "6k1/5ppp/8/8/8/8/5PPP/1R4K1 w - - 0 1",
    question: "Which moves lead to checkmate?",
  },
  {
    name: "why best",
    fen: "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4",
    question: "Why is that the best move?",
  },
  {
    name: "what if (trap)",
    fen: "r1bqkbnr/pppp1ppp/8/4p3/2BnP3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4",
    question: "What happens if I take the pawn with Nxe5?",
  },
  {
    name: "played mistake",
    fen: "r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4",
    played: "f3e5",
    question: "Why was my move bad, and what was better?",
  },
  {
    name: "threat",
    fen: "r1b1kbnr/pppp1ppp/2n5/4p3/2B1P2q/5Q2/PPPP1PPP/RNB1K1NR b KQkq - 3 3",
    question: "What is White threatening?",
  },
  {
    name: "endgame",
    fen: "8/5pk1/6p1/8/3K4/8/5PPP/8 w - - 0 1",
    question: "Who is winning and why?",
  },
  {
    name: "plan",
    fen: "r2q1rk1/pp2bppp/2n1bn2/2pp4/3P4/2PBPN2/PP1N1PPP/R1BQK2R w KQ - 0 9",
    question: "What should White do here?",
  },
]

const which = process.argv[2] ?? "gemma4-e2b"
const model =
  which === "deepseek"
    ? createOpenAICompatible({
        name: "deepseek",
        baseURL: IRIS_DEEPSEEK.baseURL,
        apiKey: process.env.DEEPSEEK_API_KEY,
      })(IRIS_DEEPSEEK.model)
    : createOpenAICompatible({ name: "litert-lm", baseURL: "http://127.0.0.1:9379/v1" })(which)

const engine = new UciEngine(processTransport(process.env.STOCKFISH ?? "stockfish"))
await engine.start()
await engine.configure({ elo: null, threads: 2, hashMb: 64 })

let sentences = 0
let refused = 0
for (const test of CASES) {
  const started = Date.now()
  const result = await answerQuestion({
    ...test,
    model,
    providerOptions: which === "deepseek" ? { deepseek: { thinking: { type: "disabled" } } } : {},
    search: async (fen, count, movetimeMs) => {
      await engine.newGame()
      return engine.analyseLines({ start: fen, moves: [], movetimeMs }, count)
    },
  })
  const check = answerChecker(test.fen, result.lines)
  const all = splitSentences(result.raw ?? "", true).whole.filter((s) => s.trim())
  sentences += all.length
  refused += result.dropped
  console.log(
    `\n=== ${test.name}: ${test.question}  (${((Date.now() - started) / 1000).toFixed(1)}s)`,
  )
  for (const line of result.lines) {
    console.log(
      `  [${line.label}] ${line.kind} ${JSON.stringify(line.score)}: ${line.san.join(" ")}`,
    )
  }
  console.log("--- raw")
  for (const sentence of all) {
    const problems = check(sentence)
    console.log(
      `${problems.length ? "  ✗" : "  ✓"} ${sentence.trim()}${problems.length ? `   <- ${problems.join("; ")}` : ""}`,
    )
  }
  console.log(`--- shown (${result.dropped} dropped)\n${result.text}`)
}
console.log(`\n${which}: ${refused} of ${sentences} sentences refused`)
engine.quit()
