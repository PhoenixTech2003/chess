import { UciEngine } from "@chess/engine"
import { processTransport } from "@chess/engine/node"
import type { BestMoveRequest, EngineStatus } from "../shared/api"
import { loadSettings } from "./settings"

let engine: UciEngine | null = null
let enginePath: string | null = null

async function ensureEngine(): Promise<UciEngine> {
  const settings = await loadSettings()
  if (engine?.running && enginePath === settings.enginePath) return engine
  engine?.quit()
  enginePath = settings.enginePath
  engine = new UciEngine(processTransport(settings.enginePath))
  await engine.start()
  return engine
}

export async function engineStatus(): Promise<EngineStatus> {
  try {
    const current = await ensureEngine()
    return { ok: true, name: current.name }
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : String(error) }
  }
}

export async function newGame(elo: number | null): Promise<void> {
  const settings = await loadSettings()
  const current = await ensureEngine()
  await current.configure({ elo, threads: settings.threads, hashMb: settings.hashMb })
  await current.newGame()
}

export async function bestMove(request: BestMoveRequest): Promise<string> {
  const current = await ensureEngine()
  return current.bestMove({ start: "startpos", ...request })
}

export function stopSearch(): void {
  engine?.stopSearch()
}

export function shutdownEngine(): void {
  engine?.quit()
  engine = null
}
