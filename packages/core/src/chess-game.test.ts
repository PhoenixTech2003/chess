import { describe, expect, test } from "bun:test"
import { createChessGame, type GameEngine } from "./chess-game"

/** Answers with the moves it's given, in order. */
function fakeEngine(replies: string[]): GameEngine {
  return {
    newGame: async () => {},
    bestMove: async () => replies.shift() ?? "0000",
    stop: () => {},
  }
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 0))
const setup = { elo: 1320, side: "white", time: "Untimed", game: 1 } as const

describe("createChessGame", () => {
  test("plays a move by squares, then Stockfish answers", async () => {
    const game = createChessGame(setup, "instant", fakeEngine(["e7e5"]))
    game.start()
    await tick()
    expect(game.view().canPlay).toBe(true)
    game.pressSquare("e2")
    expect(game.view().targets).toEqual(["e3", "e4"])
    game.pressSquare("e4")
    await tick()
    await tick()
    expect(game.view().moves.map((m) => m.san)).toEqual(["e4", "e5"])
    expect(game.view().lastMove).toEqual(["e7", "e5"])
  })

  test("plays typed moves and rejects illegal ones", async () => {
    const game = createChessGame(setup, "instant", fakeEngine(["b8c6"]))
    game.start()
    await tick()
    expect(game.playMove("Nf6")).toBe(false)
    expect(game.playMove("Nf3")).toBe(true)
    await tick()
    await tick()
    expect(game.playMove("d2d4")).toBe(true)
    expect(game.view().moves.map((m) => m.san)).toEqual(["Nf3", "Nc6", "d4"])
  })

  test("takes back the player's move and Stockfish's reply", async () => {
    const game = createChessGame(setup, "instant", fakeEngine(["e7e5"]))
    game.start()
    await tick()
    game.playMove("e4")
    await tick()
    await tick()
    game.takeBack()
    expect(game.view().moves).toEqual([])
    expect(game.view().turn).toBe("w")
  })

  test("tells subscribers about changes, and resigning ends the game", async () => {
    const game = createChessGame(setup, "instant", fakeEngine([]))
    let calls = 0
    game.subscribe(() => calls++)
    game.start()
    await tick()
    game.resign()
    expect(calls).toBeGreaterThan(0)
    expect(game.view().outcome).toEqual({ kind: "resignation", winner: "b" })
  })
})

test("an opening travels to Stockfish and PGN, without using the clock or allowing undo into the line", async () => {
  const engine = fakeEngine([])
  const requests: (readonly string[])[] = []
  engine.bestMove = async ({ moves }) => {
    requests.push(moves)
    return requests.length === 1 ? "b8c6" : "a7a6"
  }
  const game = createChessGame({ ...setup, opening: "e4 e5 Nf3", time: "3+2" }, "instant", engine)
  expect(game.clockFor("w")).toBe(180000)
  const stop = game.start()
  try {
    await tick()
    expect(requests).toEqual([["e2e4", "e7e5", "g1f3"]])
    expect(game.view().canTakeBack).toBe(false)
    expect(
      game
        .view()
        .piecesAt(1)
        .find((p) => p.square === "e4")?.id,
    ).toBe("wp-e2")
    expect(game.playMove("Bb5")).toBe(true)
    await tick()
    expect(game.pgn()).toContain("1. e4 e5 2. Nf3 Nc6 3. Bb5 a6")
    game.takeBack()
    game.takeBack()
    expect(game.view().moves.map((m) => m.san)).toEqual(["e4", "e5", "Nf3", "Nc6"])
  } finally {
    stop()
  }
})
