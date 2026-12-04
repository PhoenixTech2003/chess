import { type ChildProcess, spawn } from "node:child_process"
import { existsSync } from "node:fs"
import { homedir } from "node:os"
import { join } from "node:path"

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

async function answers(url: string): Promise<boolean> {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(1500) })
    return response.ok
  } catch {
    return false
  }
}

/**
 * A helper server on this computer (litert-lm, pocket-tts). `ensure` starts it when nothing
 * answers at `health`; `stop` ends it only if the app started it.
 */
export function localServer(input: {
  command: string
  args: string[]
  health: string
  /** Runs before the server is started, such as writing its config. */
  setup?: () => Promise<void>
  /** How long it may take to answer the first time (installs and downloads). Default 60 s. */
  startupSeconds?: number
}) {
  let child: ChildProcess | null = null
  let starting: Promise<boolean> | null = null

  async function start(): Promise<boolean> {
    if (await answers(input.health)) return true
    await input.setup?.()
    // Launched from the desktop, PATH often lacks ~/.local/bin, where uv installs tools.
    const local = join(homedir(), ".local/bin", input.command)
    const process = spawn(existsSync(local) ? local : input.command, input.args, {
      stdio: "ignore",
    })
    child = process
    let exited = false
    process.once("error", () => {
      exited = true
    })
    process.once("exit", () => {
      exited = true
      if (child === process) child = null
    })
    for (let i = 0; i < (input.startupSeconds ?? 60) * 2 && !exited; i++) {
      await sleep(500)
      if (await answers(input.health)) return true
    }
    return false
  }

  return {
    async ensure(): Promise<boolean> {
      starting ??= start()
      const ok = await starting
      if (!ok) starting = null
      return ok
    },
    stop(): void {
      child?.kill()
      child = null
      starting = null
    },
  }
}
