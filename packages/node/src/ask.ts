import type { EngineScore } from "@chess/engine"
import {
  ASK_SYSTEM,
  type AskInput,
  type AskLine,
  type AskTurn,
  type AskUpdate,
  answerChecker,
  askFacts,
  askLine,
  askPrompt,
  moveInQuestion,
  moveWords,
  playLine,
  scoreWords,
  splitSentences,
  threatFen,
} from "@chess/game"
import { type LanguageModel, streamText } from "ai"

type ProviderOptions = Parameters<typeof streamText>[0]["providerOptions"]

const FEN_OK = /^[pnbrqkPNBRQK1-8/]{15,71} [wb] (-|[KQkq]{1,4}) (-|[a-h][36]) \d{1,3} \d{1,4}$/
const UCI_OK = /^[a-h][1-8][a-h][1-8][qrbn]?$/

/** Narrows a question that crossed the IPC boundary, or null. */
export function parseAskInput(value: unknown): AskInput | null {
  if (typeof value !== "object" || value === null) return null
  const v = value as Record<string, unknown>
  if (typeof v.fen !== "string" || !FEN_OK.test(v.fen)) return null
  if (typeof v.question !== "string" || !v.question.trim()) return null
  if (v.played != null && (typeof v.played !== "string" || !UCI_OK.test(v.played))) return null
  if (v.you != null && v.you !== "w" && v.you !== "b") return null
  const history = Array.isArray(v.history)
    ? v.history
        .filter(
          (turn): turn is AskTurn =>
            typeof turn === "object" &&
            turn !== null &&
            typeof (turn as AskTurn).question === "string" &&
            typeof (turn as AskTurn).answer === "string",
        )
        .slice(-2)
        .map((turn) => ({
          question: turn.question.slice(0, 500),
          answer: turn.answer.slice(0, 1500),
        }))
    : []
  try {
    playLine(v.fen, [])
  } catch {
    return null
  }
  return {
    fen: v.fen,
    played: (v.played as string | null | undefined) ?? null,
    you: (v.you as "w" | "b" | null | undefined) ?? null,
    question: v.question.slice(0, 500),
    history,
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
  const { fen, question } = input
  const movetime = MATE.test(question) ? 2500 : 1200
  const best = await search(fen, 3, movetime)
  const lines: AskLine[] = best.map((found, i) =>
    askLine({ label: LABELS[i] ?? "?", kind: "best", fen, uci: found.pv, score: found.score }),
  )
  const covered = (uci: string) => lines.some((line) => line.uci[0] === uci)

  const after = async (kind: "played" | "asked", uci: string) => {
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
  if (input.played && playLine(fen, [input.played]).length && !covered(input.played)) {
    await after("played", input.played)
  }
  const asked = moveInQuestion(fen, question)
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

/** A written answer from the facts alone, for when there's no model or nothing it said held up. */
export function writtenAnswer(lines: readonly AskLine[]): string {
  const best = lines[0]
  const first = best && playLine(best.fen, best.uci.slice(0, 1))[0]
  if (!best || !first) return "Stockfish doesn't see any legal move here."
  return `Stockfish's best move here is ${moveWords(first)}. Its verdict: ${scoreWords(best.score)}.\n[${best.label}]`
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
  const lines = await linesFor(input, input.search)
  onUpdate({ lines, text: "", done: false, dropped: 0 })
  const written = { lines, text: writtenAnswer(lines), done: true, dropped: 0 }
  if (!input.model) return written

  const check = answerChecker(input.fen, lines)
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
      system: ASK_SYSTEM,
      prompt: askPrompt(
        askFacts({ fen: input.fen, you: input.you, lines }),
        input.question,
        input.history,
      ),
      maxOutputTokens: 400,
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
  if (!answer) return { ...written, dropped, raw }
  // Every answer shows a board: the line it's about, or Stockfish's best.
  if (!/\[[A-Z]\]/.test(answer)) {
    const main = lines.find((line) => line.kind !== "best") ?? lines[0]
    if (main) answer += `\n\n[${main.label}]`
  }
  return { lines, text: answer, done: true, dropped, raw }
}
