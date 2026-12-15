import type { EngineScore } from "@chess/engine"
import {
  ASK_SYSTEM,
  type AskInput,
  type AskLine,
  type AskUpdate,
  answerChecker,
  askAnalysis,
  askFacts,
  askLine,
  askPrompt,
  BOARD_SYSTEM,
  boardContext,
  describePosition,
  explainBest,
  moveInQuestion,
  moveWords,
  playLine,
  questionDetail,
  recentMoves,
  scoreWords,
  selectedPiece,
  splitSentences,
  threatFen,
} from "@chess/game"
import { type LanguageModel, streamText } from "ai"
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
  const { fen, played } = askAnalysis(input)
  const movetime = MATE.test(question) ? 2500 : 1200
  const best = await search(fen, 3, movetime)
  const lines: AskLine[] = best.map((found, i) =>
    askLine({ label: LABELS[i] ?? "?", kind: "best", fen, uci: found.pv, score: found.score }),
  )
  const covered = (uci: string) => lines.some((line) => line.uci[0] === uci)

  const after = async (kind: "played" | "asked" | "solution", uci: string) => {
    const movedFen = playLine(fen, [uci])[0]?.after ?? fen
    const [reply] = await search(movedFen, 1, 800)
    lines.push(
      askLine({
        label: LABELS[lines.length] ?? "?",
        kind,
        fen,
        uci: [uci, ...(reply?.pv ?? [])],
        score: reply?.score ?? { cp: 0 },
        scoredFen: movedFen,
      }),
    )
  }
  if (played && playLine(fen, [played]).length && !covered(played)) {
    await after("played", played)
  }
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
  return `The key move: ${words}. After that, ${scoreWords(line.score)}.`
}

/** A written answer from the facts alone, for when there's no model or nothing it said held up. */
export function writtenAnswer(lines: readonly AskLine[]): string {
  const best = lines[0]
  const text = keyMove(best)
  return best && text ? `${text}\n[${best.label}]` : "There's no legal move here."
}

/**
 * Answers a question about a position: Stockfish's lines first, then the model's answer, shown
 * one checked sentence at a time. A sentence that names a piece, square, move or mate the facts
 * don't have is dropped; if nothing holds up, the written answer stands in.
 */
export async function answerQuestion(
  input: AskInput & {
    model: LanguageModel | null
    search: SearchLines
    providerOptions?: ProviderOptions
    timeoutMs?: number
  },
  onUpdate: (update: AskUpdate) => void = () => {},
): Promise<AskUpdate> {
  const expected = input.exercise?.expected
  if (
    expected &&
    /\bhint\b|without (?:telling|giving|showing)|no spoilers?/i.test(input.question)
  ) {
    const clue = explainBest(input.fen, { pv: [expected], score: { cp: 0 } })
    if (clue) return { lines: [], text: clue.idea, done: true, dropped: 0 }
  }
  const detail = questionDetail(input.question)
  const factual = detail !== "analysis"
  const lines = factual ? [] : await linesFor(input, input.search)
  onUpdate({ lines, text: "", done: false, dropped: 0 })
  const written = {
    lines,
    text: factual
      ? `${boardContext(input, detail)}\n${describePosition(input.fen).split("\n")[0]}`
      : writtenAnswer(lines),
    done: true,
    dropped: 0,
  }
  if (!input.model) return written

  const check = answerChecker(input, lines)
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), input.timeoutMs ?? 90_000)
  let raw = ""
  let text = ""
  let dropped = 0
  let used = 0
  const take = (done: boolean) => {
    const { whole } = splitSentences(raw.slice(used), done)
    for (const sentence of whole) {
      used += sentence.length
      if (check(sentence).length) dropped++
      else text += sentence
    }
  }
  try {
    const result = streamText({
      model: input.model,
      system: factual ? BOARD_SYSTEM : ASK_SYSTEM,
      prompt: askPrompt(askFacts({ ...input, lines }), input.question, input.history),
      maxOutputTokens: factual ? 150 : 400,
      temperature: 0.2,
      providerOptions: input.providerOptions,
      maxRetries: 0,
      abortSignal: controller.signal,
    })
    for await (const delta of result.textStream) {
      raw += delta
      const before = text
      take(false)
      if (text !== before) onUpdate({ lines, text: text.trim(), done: false, dropped })
    }
    take(true)
  } catch {
    // Cut off: keep the sentences that finished.
    take(false)
  } finally {
    clearTimeout(timer)
    controller.abort()
  }
  let answer = text.trim()
  if (!answer.replace(/\[[A-Z]\]/g, "").trim()) return { ...written, dropped, raw }
  // Every answer names a move and shows a board: the line it's about, or the best one.
  const main = lines.find((line) => line.kind !== "best") ?? lines[0]
  const namesMove = main?.san.some((san) => answer.includes(san.replace(/[+#]$/, "")))
  if (main && !namesMove && !/\b[a-h][1-8]\b/.test(answer)) {
    answer += `\n\n${keyMove(main) ?? ""}`
  }
  if (main && !/\[[A-Z]\]/.test(answer)) answer += `\n\n[${main.label}]`
  return { lines, text: answer, done: true, dropped, raw }
}
