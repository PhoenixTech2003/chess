import { writeFile } from "node:fs/promises"
import { availableParallelism } from "node:os"
import { join } from "node:path"
import { createOpenAICompatible } from "@ai-sdk/openai-compatible"
import { type Analysis, UciEngine } from "@chess/engine"
import { processTransport } from "@chess/engine/node"
import {
  type AskUpdate,
  cleanIrisLine,
  fallbackIrisLine,
  IRIS_DEEPSEEK,
  IRIS_SHARP_SYSTEM,
  type IrisPieces,
  type IrisProfile,
  irisDraft,
  irisGemmaRequest,
  irisPieces,
  irisSharpPrompt,
  irisStarts,
  parseIrisEvent,
} from "@chess/game"
import { type LanguageModel, streamText } from "ai"
import { answerQuestion, parseAskInput } from "./ask"
import { localServer } from "./local-server"

const PORT = 9379
const BASE_URL = `http://127.0.0.1:${PORT}/v1`
const gemma = createOpenAICompatible({ name: "litert-lm", baseURL: BASE_URL })
const deepseek = (apiKey: string) =>
  createOpenAICompatible({ name: "deepseek", baseURL: IRIS_DEEPSEEK.baseURL, apiKey })(
    IRIS_DEEPSEEK.model,
  )
const NO_THINKING = { deepseek: { thinking: IRIS_DEEPSEEK.thinking } }

export type CoachSettings = {
  /** The Stockfish binary: a path, or a command found on PATH. */
  enginePath: string
  /** The local model to use when no DeepSeek key is configured. */
  coachModel: string
  /** With a key, Iris speaks through DeepSeek first and falls back to Gemma. */
  deepseekApiKey: string
}

/**
 * Iris's helpers: a full-strength Stockfish that rates moves, and her lines: DeepSeek when there's
 * a key, else (or when it fails) Gemma served by litert-lm on this computer, else a written line.
 * `dataDir` holds litert-lm's config.
 */
export function createCoach(options: { dataDir: string; settings: () => Promise<CoachSettings> }) {
  const loadSettings = options.settings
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

  /** Stockfish's view of a position: a quick 250 ms look for Iris. */
  function analysePosition(moves: readonly string[]): Promise<Analysis> {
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
  const litertConfig = () => join(options.dataDir, "litert-lm.json")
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

  const coachStatus = () => litert.ensure()

  async function localModel(settings: CoachSettings) {
    if (!(await coachStatus())) return null
    return gemma(settings.deepseekApiKey ? "gemma4-e4b" : settings.coachModel)
  }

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

  // Her last few lines, so the sharp profile doesn't repeat itself.
  const said: string[] = []
  function remember(line: string): string {
    said.push(line)
    if (said.length > 5) said.shift()
    return line
  }

  /**
   * Streams one of Iris's lines: DeepSeek's sharp profile first, then Gemma (with the board when
   * the move has one), then a written line. `show` gets the text that may be on screen so far, whole checked words only;
   * the returned line is the final one.
   */
  async function speak(input: unknown, show: (text: string) => void): Promise<string> {
    const event = parseIrisEvent(input)
    if (!event) return "Hmm."
    const settings = await loadSettings()
    if (settings.deepseekApiKey) {
      const line = await stream(
        {
          model: deepseek(settings.deepseekApiKey),
          system: IRIS_SHARP_SYSTEM,
          prompt: irisSharpPrompt(event, said),
          profile: "sharp",
          pieces: irisPieces(event),
          arrow: event.arrow,
          temperature: IRIS_DEEPSEEK.temperature,
          maxOutputTokens: IRIS_DEEPSEEK.maxTokens,
          providerOptions: NO_THINKING,
        },
        show,
      )
      if (line) return remember(line)
    }
    const model = await localModel(settings)
    if (!model) return remember(fallbackIrisLine(event))
    const line = await stream(
      {
        ...irisGemmaRequest(event, pickStart(irisStarts(event)), said),
        model,
        arrow: event.arrow,
      },
      show,
    )
    return remember(line ?? fallbackIrisLine(event))
  }

  /**
   * Streams one model's line, or null when it fails before saying anything or breaks a rule:
   * a broken rule ends the stream at once, so nothing she isn't allowed to say is ever shown.
   */
  async function stream(
    options: {
      model: LanguageModel
      system: string
      prompt: string
      profile: IrisProfile
      pieces: IrisPieces | null
      arrow: boolean
      temperature?: number
      maxOutputTokens: number
      providerOptions?: typeof NO_THINKING
    },
    show: (text: string) => void,
  ): Promise<string | null> {
    const { profile, arrow, pieces } = options
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 12_000)
    let raw = ""
    let shown = ""
    try {
      const result = streamText({
        model: options.model,
        system: options.system,
        prompt: options.prompt,
        temperature: options.temperature,
        maxOutputTokens: options.maxOutputTokens,
        providerOptions: options.providerOptions,
        maxRetries: 0,
        abortSignal: controller.signal,
      })
      for await (const delta of result.textStream) {
        raw += delta
        const draft = irisDraft(raw, arrow, profile, pieces)
        if (!draft.ok) return null
        if (draft.shown !== shown) {
          shown = draft.shown
          show(shown)
        }
        if (draft.done) return cleanIrisLine(shown, arrow, profile, pieces)
      }
      return cleanIrisLine(raw, arrow, profile, pieces)
    } catch {
      return cleanIrisLine(shown, arrow, profile, pieces)
    } finally {
      clearTimeout(timer)
      controller.abort()
    }
  }

  /** Stockfish's best lines from any position, queued with Iris's other analysis. */
  function searchLines(fen: string, count: number, movetimeMs: number) {
    const job = queue.then(async () => {
      const engine = await ensureAnalyst()
      return engine.analyseLines({ start: fen, moves: [], movetimeMs }, count)
    })
    queue = job.catch(() => undefined)
    return job
  }

  /**
   * Answers a question about a position from Stockfish's lines: DeepSeek when there's a key,
   * else Gemma, else a written answer. `onUpdate` gets checked sentences and boards in order.
   */
  async function ask(input: unknown, onUpdate: (update: AskUpdate) => void): Promise<AskUpdate> {
    const parsed = parseAskInput(input)
    if (!parsed) throw new Error("That question can't be asked.")
    const settings = await loadSettings()
    const provider = settings.deepseekApiKey
      ? {
          model: deepseek(settings.deepseekApiKey),
          providerOptions: NO_THINKING,
          timeoutMs: 12_000,
          fallbackModel: () => localModel(settings),
        }
      : { model: await localModel(settings), local: true }
    const {
      raw: _raw,
      lines: _lines,
      ...answer
    } = await answerQuestion({ ...parsed, ...provider, search: searchLines }, onUpdate)
    return answer
  }

  function shutdown(): void {
    analyst?.quit()
    analyst = null
    litert.stop()
  }

  return { status: coachStatus, analyse: analysePosition, speak, ask, shutdown }
}

export type Coach = ReturnType<typeof createCoach>
