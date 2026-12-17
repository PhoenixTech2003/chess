import type { EngineScore } from "@chess/engine"
import {
  ASK_BOARDS,
  ASK_SYSTEM,
  type AskInput,
  type AskLine,
  type AskPart,
  type AskUpdate,
  answerChecker,
  askAnalysis,
  askDiagram,
  askFacts,
  askLine,
  askPrompt,
  askTranscript,
  BOARD_SYSTEM,
  boardContext,
  describePosition,
  explainBest,
  moveInQuestion,
  moveToImprove,
  moveWords,
  playLine,
  questionDetail,
  recentMoves,
  scoreWords,
  selectedPiece,
  splitSentences,
  threatFen,
} from "@chess/game"
import { type LanguageModel, parsePartialJson, streamText, tool } from "ai"
import { z } from "zod"

type ProviderOptions = Parameters<typeof streamText>[0]["providerOptions"]

const FEN_OK = /^[pnbrqkPNBRQK1-8/]{15,71} [wb] (-|[KQkq]{1,4}) (-|[a-h][36]) \d{1,3} \d{1,4}$/
const UCI_OK = /^[a-h][1-8][a-h][1-8][qrbn]?$/

const color = z.enum(["w", "b"])
const square = z.templateLiteral([
  z.enum(["a", "b", "c", "d", "e", "f", "g", "h"]),
  z.enum(["1", "2", "3", "4", "5", "6", "7", "8"]),
])
const note = z.object({ from: square, to: square })
const fen = z.string().regex(FEN_OK)
const uci = z.string().regex(UCI_OK)
const question = z.object({
  fen,
  mode: z.enum(["game", "review", "retry", "puzzle"]),
  you: color.nullish(),
  orientation: color.optional(),
  selected: square.nullish(),
  replay: z.boolean().optional(),
  thinking: z.boolean().optional(),
  rating: z.enum(["best", "good", "pointless", "mistake", "blunder"]).optional(),
  reviewBest: uci.optional(),
  recent: z.object({ start: fen, moves: z.array(uci).max(8) }).optional(),
  arrow: note.nullish(),
  notes: z.array(note).max(64).optional(),
  exercise: z
    .object({
      status: z.enum(["setting-up", "solving", "wrong", "solved", "finished", "showing"]),
      hint: z.int().min(0).max(3),
      original: uci.optional(),
      attempt: uci.optional(),
      expected: uci.optional(),
      themes: z
        .array(z.string().regex(/^[a-zA-Z0-9]{1,48}$/))
        .max(32)
        .optional(),
    })
    .optional(),
  question: z.string().trim().min(1).max(500),
  history: z
    .array(
      z.object({
        question: z.string().max(500),
        answer: z.string().transform((s) => s.slice(0, 1500)),
      }),
    )
    .max(2)
    .optional(),
})

export function parseAskInput(value: unknown): AskInput | null {
  const result = question.safeParse(value)
  if (!result.success) return null
  const input = result.data
  try {
    playLine(input.fen, [])
    if (input.recent) {
      const moves = recentMoves(input)
      if (
        moves.length !== input.recent.moves.length ||
        (moves.at(-1)?.after ?? input.recent.start) !== input.fen
      )
        return null
    }
    if (input.selected && !selectedPiece(input)) return null
    if (input.reviewBest) {
      const move = moveToImprove(input)
      if (!move || !playLine(move.before, [input.reviewBest]).length) return null
    }
    if (
      input.exercise?.original &&
      !playLine(input.recent?.start ?? input.fen, [input.exercise.original]).length
    )
      return null
    for (const move of [input.exercise?.expected, input.exercise?.attempt]) {
      if (move && !playLine(input.fen, [move]).length) return null
    }
    return input
  } catch {
    return null
  }
}

/** Stockfish's best `count` lines from `fen`, each scored for the side to move. */
export type SearchLines = (
  fen: string,
  count: number,
  movetimeMs: number,
) => Promise<{ score: EngineScore; pv: string[] }[]>

const LABELS = "ABCDEFG"
const THREAT = /\bthreat|\bdanger|\battack|\bwant(s)? to\b|\bplanning\b/i
const MATE = /\bmate\b|\bcheckmate/i

/** Runs Stockfish for a question and gathers the lines the answer may talk about. */
export async function linesFor(input: AskInput, search: SearchLines): Promise<AskLine[]> {
  const { question } = input
  const { fen, played, improve } = askAnalysis(input)
  const movetime = MATE.test(question) ? 2500 : 1200
  const best = await search(fen, 3, movetime)
  // Compare the move Iris marked with the move played, even if this search ranks them differently.
  const recommended = improve ? input.reviewBest : undefined
  const candidates = recommended ? best.filter((found) => found.pv[0] === recommended) : best
  const lines: AskLine[] = candidates.map((found, i) =>
    askLine({ label: LABELS[i] ?? "?", kind: "best", fen, uci: found.pv, score: found.score }),
  )
  const covered = (uci: string) => lines.some((line) => line.uci[0] === uci)

  const after = async (kind: "best" | "played" | "asked" | "solution", uci: string) => {
    const move = playLine(fen, [uci])[0]
    if (!move) return
    const mate = move.san.endsWith("#")
    const [reply] = mate ? [] : await search(move.after, 1, 800)
    lines.push(
      askLine({
        label: LABELS[lines.length] ?? "?",
        kind,
        fen,
        uci: [uci, ...(reply?.pv ?? [])],
        score: mate ? { mate: 1 } : (reply?.score ?? { cp: 0 }),
        scoredFen: mate ? fen : move.after,
      }),
    )
  }
  if (recommended && !covered(recommended)) await after("best", recommended)
  if (played && !covered(played)) await after("played", played)
  const expected = input.exercise?.expected
  if (expected && fen === input.fen && !covered(expected)) await after("solution", expected)
  const drawn = input.notes?.findLast((note) => note.from !== note.to)
  const idea = drawn && /\barrow\b/i.test(question) ? `${drawn.from}${drawn.to}` : question
  const asked = moveInQuestion(fen, idea)
  if (asked && !covered(asked.lan)) await after("asked", asked.lan)

  const flipped = THREAT.test(question) ? threatFen(fen) : null
  if (flipped) {
    const [threat] = await search(flipped, 1, 800)
    if (threat?.pv.length) {
      lines.push(
        askLine({
          label: LABELS[lines.length] ?? "?",
          kind: "threat",
          fen: flipped,
          uci: threat.pv,
          score: threat.score,
        }),
      )
    }
  }
  return lines
}

/** The first move of a line in Iris's words: "The key move: the knight from f3 takes Black's
 * pawn on e5 (Nxe5)." Null when the line is empty. */
function keyMove(line: AskLine | undefined): string | null {
  const first = line && playLine(line.fen, line.uci.slice(0, 1))[0]
  if (!line || !first) return null
  const words = moveWords(first).replace(/^(White|Black)'s /, "the ")
  const reply = line.kind !== "best" && playLine(line.fen, line.uci.slice(0, 2))[1]
  if (reply && (line.kind === "asked" || line.kind === "played"))
    return `After ${words}, the best reply is ${moveWords(reply)}. Then ${scoreWords(line.score)}.`
  return first.san.endsWith("#")
    ? `The key move: ${words}.`
    : `The key move: ${words}. After that, ${scoreWords(line.score)}.`
}

function boardTools(lines: AskLine[], question: string) {
  const labels = lines.filter((line) => line.uci.length).map((line) => line.label)
  if (!labels.length) return undefined
  const compare =
    labels.length > 1 && /\b(compare|(?:two|2) (?:mini ?)?boards|side by side)\b/i.test(question)
  const board = z.object({
    line: z.enum(labels),
    step: z.int().min(0).describe("Moves played (0 shows first move)."),
    explanation: z.string().max(800).optional().describe("Leave out if you already explained."),
    // Small models overdo the marks; askDiagram keeps the first few that hold up.
    arrows: z.array(note).describe("Up to 3 arrows."),
    highlights: z.array(square).describe("Up to 4 squares."),
  })
  return {
    showBoard: tool({
      description:
        "Show a mini board. Circle squares with highlights. Use [] for unused marks. Add comparison only for a second line.",
      inputSchema: board.extend({ comparison: compare ? board : board.optional() }),
    }),
  }
}

/**
 * The lines an answer is about, in the order it first names their moves: at most two, and
 * never one that starts with a move the first already plays (that's its continuation).
 */
export function namedLines(text: string, lines: readonly AskLine[]): AskLine[] {
  const at = (san: string) => {
    const move = san.replace(/[+#]$/, "")
    return text.search(new RegExp(`(?<![\\w-])${move}(?![\\w-])`))
  }
  const named = lines
    .map((line) => ({ line, at: line.san[0] ? at(line.san[0]) : -1 }))
    .filter((found) => found.at >= 0)
    // Earliest mention first; on a tie the move asked about or played beats the top lines.
    .sort((a, b) => a.at - b.at || Number(a.line.kind === "best") - Number(b.line.kind === "best"))
    .map((found) => found.line)
  const first = named[0]
  const second = named.find((line) => line.san[0] && !first?.san.includes(line.san[0]))
  return first ? (second ? [first, second] : [first]) : []
}

// The evaluation script also checks the original words against all candidate lines.
type Answer = AskUpdate & { lines: AskLine[]; raw?: string }

export async function answerQuestion(
  input: AskInput & {
    model: LanguageModel | null
    /** The model is local Gemma: its server only answers a tool call once it's whole. */
    local?: boolean
    fallbackModel?: () => Promise<LanguageModel | null>
    search: SearchLines
    providerOptions?: ProviderOptions
    timeoutMs?: number
  },
  onUpdate: (update: AskUpdate) => void = () => {},
): Promise<Answer> {
  const expected = input.exercise?.expected
  if (
    expected &&
    /\bhint\b|without (?:telling|giving|showing)|no spoilers?/i.test(input.question)
  ) {
    const clue = explainBest(input.fen, { pv: [expected], score: { cp: 0 } })
    if (clue) return { lines: [], parts: [{ text: clue.idea }], done: true, dropped: 0 }
  }
  const detail = questionDetail(input.question)
  const factual = detail !== "analysis"
  const lines = factual ? [] : await linesFor(input, input.search)
  const recommended = !factual && askAnalysis(input).improve ? lines[0] : undefined
  const focus = recommended ?? lines.find((line) => line.kind !== "best") ?? lines[0]
  const check = answerChecker(input, lines)
  const prompt = askPrompt(askFacts({ ...input, lines }), input.question, input.history)
  const tools = boardTools(lines, input.question)

  // Reuse the position and searches, but never mix two models' streamed answers.
  let answer =
    input.model &&
    (await generate(input.model, !input.local, input.providerOptions, input.timeoutMs))
  if (!answer?.complete && input.fallbackModel) {
    const model = await input.fallbackModel()
    if (model) {
      const local = await generate(model, false)
      if (local.parts.length || !answer?.parts.length) answer = local
    }
  }
  const { parts = [], dropped = 0, raw = "" } = answer ?? {}
  if (parts.length) return { parts, lines, done: true, dropped, raw }

  const text = factual
    ? `${boardContext(input, detail)}\n${describePosition(input.fen).split("\n")[0]}`
    : (keyMove(focus) ?? "There's no legal move here.")
  const written: AskPart[] = [{ text }]
  if (focus?.uci.length) written.push({ line: focus, step: 0, notes: [] })
  return { parts: written, lines, done: true, dropped, raw }

  async function generate(
    model: LanguageModel,
    useTools: boolean,
    providerOptions?: ProviderOptions,
    timeoutMs = 90_000,
  ) {
    let complete = false
    let parts: AskPart[] = []
    let dropped = 0
    let raw = ""
    const update = () => onUpdate({ parts, done: false, dropped })
    update()
    const shown = new Set<string>()
    // A board's explanation shown so far, by tool call: small models are slow, so its finished
    // sentences appear while the call is still arriving and the board follows when it's done.
    const calls = new Map<string, { json: string; said: string }>()
    let pending = ""
    function take(delta: string, done: boolean) {
      raw += delta
      const { whole, rest } = splitSentences(pending + delta, done)
      pending = rest
      for (const sentence of whole) {
        if (check(sentence).length) {
          dropped++
          continue
        }
        const last = parts.at(-1)
        if (last && "text" in last) parts = [...parts.slice(0, -1), { text: last.text + sentence }]
        else if (sentence.trim()) parts = [...parts, { text: sentence }]
      }
    }
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    try {
      const result = streamText({
        model,
        system: factual
          ? BOARD_SYSTEM
          : `${ASK_SYSTEM}\n${tools && useTools ? ASK_BOARDS.tool : ASK_BOARDS.words}`,
        prompt,
        tools: useTools ? tools : undefined,
        maxOutputTokens: factual ? 150 : 600,
        temperature: 0.2,
        providerOptions,
        maxRetries: 0,
        abortSignal: controller.signal,
      })
      for await (const event of result.fullStream) {
        const before = parts
        if (event.type === "text-delta") take(event.text, false)
        if (event.type === "tool-input-start" && event.toolName === "showBoard") {
          take("", true)
          calls.set(event.id, { json: "", said: "" })
        }
        const call = event.type === "tool-input-delta" ? calls.get(event.id) : undefined
        if (event.type === "tool-input-delta" && call) {
          call.json += event.delta
          const { value } = await parsePartialJson(call.json)
          const board = value && typeof value === "object" && !Array.isArray(value) ? value : {}
          const line = "line" in board ? board.line : undefined
          const explanation = "explanation" in board ? board.explanation : undefined
          if (
            typeof line === "string" &&
            typeof explanation === "string" &&
            !shown.has(line) &&
            lines.some((candidate) => candidate.label === line && candidate.uci.length)
          ) {
            const whole = splitSentences(explanation, false).whole.join("")
            if (whole.length > call.said.length) {
              take((raw && !call.said ? "\n" : "") + whole.slice(call.said.length), false)
              call.said = whole
            }
          }
        }
        if (event.type === "tool-call" && !event.dynamic && event.toolName === "showBoard") {
          for (const board of [event.input, event.input.comparison]) {
            if (!board || shown.has(board.line) || shown.size >= 2) continue
            const { line, step, arrows, highlights, explanation = "" } = board
            const found = lines.find((candidate) => candidate.label === line)
            if (!found) continue
            const diagram = askDiagram(found, step, arrows, highlights)
            if (!diagram) continue
            shown.add(line)
            take("", true)
            const previous = parts.at(-1)
            const intro = previous && "text" in previous ? previous.text.trim() : ""
            const said = board === event.input ? calls.get(event.toolCallId)?.said : undefined
            if (said) take(explanation.slice(said.length), true)
            else if (!intro.endsWith(explanation.trim()))
              take((raw ? "\n" : "") + explanation, true)
            const last = parts.at(-1)
            if (!last || !("text" in last)) parts = [...parts, { text: keyMove(found) ?? "" }]
            parts = [...parts, diagram]
          }
        }
        if (event.type === "finish") {
          if (event.finishReason === "stop") take("", true)
          complete = event.finishReason === "stop" || event.finishReason === "tool-calls"
        }
        if (parts !== before) update()
      }
    } catch {
      // On interruption keep only completed sentences and validated boards.
    } finally {
      clearTimeout(timer)
      controller.abort()
    }
    // "Instead of X, play Y" mentions the mistake first. Show the recommendation first.
    if (!useTools && !factual && parts.length) {
      const named = namedLines(askTranscript(parts), lines)
      const boards = recommended
        ? [recommended, ...named.filter((line) => line !== recommended)].slice(0, 2)
        : named
      for (const line of boards.length ? boards : focus?.uci.length ? [focus] : [])
        parts = [...parts, { line, step: 0, notes: [] }]
      if (parts.some((part) => "line" in part)) update()
    }
    return { parts, dropped, raw, complete: complete && parts.length > 0 }
  }
}
