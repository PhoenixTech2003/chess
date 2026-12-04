import { writeFile } from "node:fs/promises"
import { availableParallelism } from "node:os"
import { join } from "node:path"
import { createOpenAICompatible } from "@ai-sdk/openai-compatible"
import { type Analysis, UciEngine } from "@chess/engine"
import { processTransport } from "@chess/engine/node"
import {
  cleanIrisLine,
  fallbackIrisLine,
  IRIS_SYSTEM,
  irisDraft,
  irisPrompt,
  irisStarts,
  parseIrisEvent,
} from "@chess/game"
import { streamText } from "ai"
import { app } from "electron"
import { localServer } from "./local-server"
import { loadSettings } from "./settings"

const PORT = 9379
const BASE_URL = `http://127.0.0.1:${PORT}/v1`
const gemma = createOpenAICompatible({ name: "litert-lm", baseURL: BASE_URL })

// Analysis runs on its own full-strength Stockfish, so the opponent's strength setting never
// changes what Iris thinks of a move.
let analyst: UciEngine | null = null
let analystPath: string | null = null
const analyses = new Map<string, Analysis>()
let queue: Promise<unknown> = Promise.resolve()

async function ensureAnalyst(): Promise<UciEngine> {
  const settings = await loadSettings()
  if (analyst?.running && analystPath === settings.enginePath) return analyst
  analyst?.quit()
  analystPath = settings.enginePath
  analyst = new UciEngine(processTransport(settings.enginePath))
  await analyst.start()
  await analyst.configure({ elo: null, threads: 1, hashMb: 64 })
  return analyst
}

export function analysePosition(moves: readonly string[]): Promise<Analysis> {
  const key = moves.join(" ")
  const cached = analyses.get(key)
  if (cached) return Promise.resolve(cached)
  const job = queue.then(async () => {
    const again = analyses.get(key)
    if (again) return again
    const engine = await ensureAnalyst()
    const result = await engine.analyse({ start: "startpos", moves, movetimeMs: 250 })
    analyses.set(key, result)
    if (analyses.size > 500) {
      const oldest = analyses.keys().next().value
      if (oldest !== undefined) analyses.delete(oldest)
    }
    return result
  })
  queue = job.catch(() => undefined)
  return job
}

// litert-lm serves Gemma over an OpenAI-compatible API.
// Gemma runs on the CPU (litert-lm's GPU backend fails on this machine's Vulkan driver), and
// its default thread count leaves her slow to answer: 8 threads cut the wait by about a third.
const litertConfig = () => join(app.getPath("userData"), "litert-lm.json")
const litert = localServer({
  command: "litert-lm",
  args: ["serve", "--port", String(PORT), "--config", litertConfig()],
  health: `${BASE_URL}/models`,
  setup: () =>
    writeFile(
      litertConfig(),
      JSON.stringify({ default: { cpu_thread_count: Math.min(8, availableParallelism()) } }),
    ),
})

export const coachStatus = () => litert.ensure()

// Starts used lately, so she doesn't open the same way twice in a short while.
const recent: string[] = []
function pickStart(options: string[]): string {
  const fresh = options.filter((option) => !recent.includes(option))
  const pool = fresh.length ? fresh : options
  const start = pool[Math.floor(Math.random() * pool.length)] ?? ""
  recent.push(start)
  if (recent.length > 4) recent.shift()
  return start
}

/**
 * Streams one of Iris's lines. `show` gets the text that may be on screen so far, whole checked
 * words only; the returned line is the final one. Any rule broken mid-stream ends it and swaps
 * in a written line, so nothing she isn't allowed to say is ever shown.
 */
export async function speak(input: unknown, show: (text: string) => void): Promise<string> {
  const event = parseIrisEvent(input)
  if (!event) return "Hmm."
  const fallback = fallbackIrisLine(event)
  if (!(await coachStatus())) return fallback
  const settings = await loadSettings()
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 12_000)
  let raw = ""
  let shown = ""
  try {
    const result = streamText({
      model: gemma(settings.coachModel),
      system: IRIS_SYSTEM,
      prompt: irisPrompt(event, pickStart(irisStarts(event))),
      maxOutputTokens: 60,
      maxRetries: 0,
      abortSignal: controller.signal,
    })
    for await (const delta of result.textStream) {
      raw += delta
      const draft = irisDraft(raw, event.arrow)
      if (!draft.ok) return fallback
      if (draft.shown !== shown) {
        shown = draft.shown
        show(shown)
      }
      if (draft.done) return cleanIrisLine(shown, event.arrow) ?? fallback
    }
    return cleanIrisLine(raw, event.arrow) ?? fallback
  } catch {
    return cleanIrisLine(shown, event.arrow) ?? fallback
  } finally {
    clearTimeout(timer)
    controller.abort()
  }
}

export function shutdownCoach(): void {
  analyst?.quit()
  analyst = null
  litert.stop()
}
