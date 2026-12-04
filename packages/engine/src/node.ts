import { spawn } from "node:child_process"
import { createInterface } from "node:readline"
import type { OpenTransport } from "./uci-engine"

/** Runs an engine binary, like Stockfish, as a child process. */
export function processTransport(command: string, args: readonly string[] = []): OpenTransport {
  return ({ onLine, onExit }) => {
    const child = spawn(command, args, { stdio: "pipe" })
    child.once("error", (error) =>
      onExit(new Error(`Could not start ${command}: ${error.message}`)),
    )
    child.once("exit", (code) =>
      onExit(new Error(`The engine stopped (exit code ${code ?? "none"}).`)),
    )
    createInterface({ input: child.stdout }).on("line", onLine)
    return {
      write: (line) => child.stdin.write(`${line}\n`),
      close: () => child.kill(),
    }
  }
}
