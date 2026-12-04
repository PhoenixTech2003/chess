import { afterEach, describe, expect, test } from "bun:test"
import { fileURLToPath } from "node:url"
import { processTransport } from "./node"
import { UciEngine } from "./uci-engine"

const fake = fileURLToPath(new URL("../test/fake-engine.ts", import.meta.url))
let engine: UciEngine

afterEach(() => engine?.quit())

describe("UciEngine", () => {
  test("starts, reads the engine's name and returns a best move", async () => {
    engine = new UciEngine(processTransport(process.execPath, [fake]))
    await engine.start()
    expect(engine.name).toBe("FakeFish 1")
    await engine.configure({ elo: 1900, threads: 2, hashMb: 64 })
    await engine.newGame()
    expect(await engine.bestMove({ start: "startpos", moves: [], movetimeMs: 10 })).toBe("e2e4")
    expect(
      await engine.bestMove({
        start: "startpos",
        moves: ["e2e4"],
        clock: { wtime: 60_000, btime: 60_000, winc: 0, binc: 0 },
      }),
    ).toBe("e7e5")
  })

  test("analyses a position into a best move, a score and a line", async () => {
    engine = new UciEngine(processTransport(process.execPath, [fake]))
    await engine.start()
    expect(await engine.analyse({ start: "startpos", moves: [], movetimeMs: 10 })).toEqual({
      bestMove: "e2e4",
      score: { cp: 20 },
      pv: ["e2e4"],
    })
  })

  test("rejects when the binary doesn't exist", async () => {
    engine = new UciEngine(processTransport("/nonexistent/stockfish"))
    await expect(engine.start()).rejects.toThrow("Could not start")
    expect(engine.running).toBe(false)
  })
})
