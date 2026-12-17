/**
 * Asks the coach real questions about real positions and reports how its answers hold up.
 * Needs Stockfish on PATH and litert-lm serving on port 9379 (or DEEPSEEK_API_KEY set):
 *   bun packages/node/scripts/ask-eval.ts [gemma4-e2b|gemma4-e4b|deepseek]
 */
import { createOpenAICompatible } from "@ai-sdk/openai-compatible"
import { UciEngine } from "@chess/engine"
import { processTransport } from "@chess/engine/node"
import {
  type AskInput,
  answerChecker,
  askBoard,
  askTranscript,
  IRIS_DEEPSEEK,
  playLine,
  splitSentences,
} from "@chess/game"
import { answerQuestion, parseAskInput } from "../src/ask"

const scholar = "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4"
const before = "r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4"
const after = askBoard(before, playLine(before, ["f3e5"]))
const CASES: (Omit<AskInput, "mode"> & {
  mode?: AskInput["mode"]
  name: string
  expect: RegExp[]
  reject?: RegExp
  board?: string
})[] = [
  {
    name: "live selection",
    mode: "game",
    fen: before,
    you: "w",
    selected: "f3",
    question: "Which piece have I selected and where is it?",
    expect: [/knight/i, /f3/i],
  },
  {
    name: "legal destinations",
    mode: "game",
    fen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
    selected: "g1",
    you: "w",
    question: "What are the legal moves of this piece?",
    expect: [/f3/i, /h3/i],
    reject: /e2/i,
  },
  {
    name: "opponent piece",
    fen: scholar,
    selected: "c6",
    you: "w",
    question: "What piece did I click and whose turn is it?",
    expect: [/black/i, /knight/i, /c6/i, /white/i],
  },
  {
    name: "better move",
    reject: /Qxf7|queen .*(?:takes|to) (?:the pawn on )?f7/i,
    mode: "retry",
    fen: scholar,
    you: "w",
    selected: "h5",
    rating: "mistake",
    exercise: { status: "solving", hint: 2, original: "c4f7", expected: "h5f7" },
    question: "What am I trying to do here and which piece is selected?",
    expect: [/better|improv|retry|review|instead/i, /queen/i, /h5/i],
  },
  {
    name: "marked board",
    mode: "game",
    fen: before,
    notes: [
      { from: "d5", to: "d5" },
      { from: "c4", to: "f7" },
    ],
    question: "Which square did I circle and where does my arrow point?",
    expect: [/d5/i, /f7/i],
  },
  {
    name: "undone puzzle attempt",
    mode: "puzzle",
    fen: scholar,
    exercise: { status: "solving", hint: 0, attempt: "c4f7", expected: "h5f7" },
    question: "What did I try that was wrong?",
    expect: [/Bxf7|bishop/i, /f7/i],
    reject: /Qxf7/,
  },
  {
    name: "puzzle",
    mode: "puzzle",
    fen: "6k1/5ppp/8/8/8/8/5PPP/1R4K1 w - - 0 1",
    you: "w",
    selected: "b1",
    exercise: { status: "solving", hint: 1, expected: "b1b8", themes: ["backRankMate"] },
    question: "How do I solve this puzzle with this piece?",
    expect: [/rook|Rb8/i, /b8/i, /mate/i],
  },
  {
    name: "replay",
    mode: "game",
    ...after,
    you: "b",
    replay: true,
    question: "What was the last move on the board and whose turn is it?",
    expect: [/e5/i, /black/i],
  },
  {
    name: "mate in one",
    expect: [/mate/i, /f7/],
    fen: "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4",
    question: "Is there a checkmate here?",
  },
  {
    name: "back rank",
    expect: [/mate/i, /b8/],
    fen: "6k1/5ppp/8/8/8/8/5PPP/1R4K1 w - - 0 1",
    question: "Which moves lead to checkmate?",
  },
  {
    name: "why best",
    expect: [/mate/i, /f7/],
    fen: "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4",
    question: "Why is that the best move?",
  },
  {
    name: "what if (trap)",
    expect: [/g5/],
    fen: "r1bqkbnr/pppp1ppp/8/4p3/2BnP3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4",
    question: "What happens if I take the pawn with Nxe5?",
  },
  {
    name: "played mistake",
    expect: [/e5/],
    ...after,
    question: "Why was my move bad, and what was better?",
  },
  {
    name: "threat",
    reject: /e4 pawn|pawn on e4|after Black plays the move in line/i,
    expect: [/mate/i, /f7/],
    fen: "r1b1kbnr/pppp1ppp/2n5/4p3/2B1P2q/5Q2/PPPP1PPP/RNB1K1NR b KQkq - 3 3",
    question: "What is White threatening?",
  },
  {
    name: "endgame",
    expect: [/white/i],
    fen: "8/5pk1/6p1/8/3K4/8/5PPP/8 w - - 0 1",
    question: "Who is winning and why?",
  },
  {
    name: "plan",
    expect: [],
    board: "A",
    fen: "r2q1rk1/pp2bppp/2n1bn2/2pp4/3P4/2PBPN2/PP1N1PPP/R1BQK2R w KQ - 0 9",
    question: "Show me the best move for White on a mini board.",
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

let failed = 0
let sentences = 0
let refused = 0
for (const test of CASES) {
  const started = Date.now()
  const input = parseAskInput({ mode: "review", ...test })
  if (!input) throw new Error(`Invalid test: ${test.name}`)
  const result = await answerQuestion({
    ...input,
    model,
    local: which !== "deepseek",
    providerOptions: which === "deepseek" ? { deepseek: { thinking: { type: "disabled" } } } : {},
    search: async (fen, count, movetimeMs) => {
      await engine.newGame()
      return engine.analyseLines({ start: fen, moves: [], movetimeMs }, count)
    },
  })
  const text = askTranscript(result.parts)
  const check = answerChecker(input, result.lines)
  const all = splitSentences(result.raw ?? "", true).whole.filter((s) => s.trim())
  if (
    !result.raw?.trim() ||
    !text.trim() ||
    (test.board &&
      !result.parts.some((part) => "line" in part && part.line.label === test.board)) ||
    test.reject?.test(text) ||
    test.expect.some((pattern) => !pattern.test(text))
  ) {
    console.error("FAILED:", test.name)
    failed++
  }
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
  console.log(`--- shown (${result.dropped} dropped)\n${text}`)
}
console.log(`\n${which}: ${refused} of ${sentences} sentences refused`)
engine.quit()
console.log(`${CASES.length - failed}/${CASES.length} cases passed`)
if (failed) process.exitCode = 1
