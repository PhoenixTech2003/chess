import { describe, expect, test } from "bun:test"
import { explainMistake } from "./explain"

describe("explainMistake", () => {
  test("a missed mate", () => {
    const explained = explainMistake({
      fen: "6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1",
      played: "g1f2",
      best: { score: { mate: 1 }, pv: ["a1a8"] },
      reply: { score: { cp: -500 }, pv: ["g8f8"] },
    })
    expect(explained?.idea).toBe("There’s a checkmate here. Look at their king.")
    expect(explained?.piece).toBe("Look at your rook on a1.")
    expect(explained?.answer).toBe("Rook to a8 (Ra8#): it’s checkmate.")
    expect(explained?.why).toBeNull()
  })

  test("a fork with check names both targets", () => {
    const explained = explainMistake({
      fen: "2r1k3/8/8/8/4N3/8/8/4K3 w - - 0 1",
      played: "e1e2",
      best: { score: { cp: 500 }, pv: ["e4d6", "e8e7", "d6c8"] },
      reply: { score: { cp: 0 }, pv: [] },
    })
    expect(explained?.idea).toBe("One of your pieces can hit two things at once.")
    expect(explained?.answer).toBe(
      "Knight to d6 (Nd6+): it attacks their rook and king at once and Stockfish has you winning a rook.",
    )
  })

  test("a move that hangs the queen", () => {
    const explained = explainMistake({
      fen: "3rk3/8/8/8/8/8/8/3QK3 w - - 0 1",
      played: "d1d5",
      best: { score: { cp: -480 }, pv: ["e1e2"] },
      reply: { score: { cp: 900 }, pv: ["d8d5"] },
    })
    expect(explained?.why).toBe("Your move lets them take your queen.")
  })

  test("names the reply when nothing is lost outright", () => {
    const explained = explainMistake({
      fen: "4k3/8/8/8/8/8/4P3/4K1N1 w - - 0 1",
      played: "e1d1",
      best: { score: { cp: 150 }, pv: ["g1f3"] },
      reply: { score: { cp: -20 }, pv: ["e8d7"] },
    })
    expect(explained?.why).toBe("After your move, their best answer is king to d7 (Kd7).")
  })

  test("a missed free piece", () => {
    const explained = explainMistake({
      fen: "4k3/8/8/3n4/8/8/8/3RK3 w - - 0 1",
      played: "e1e2",
      best: { score: { cp: 400 }, pv: ["d1d5"] },
      reply: { score: { cp: -100 }, pv: ["d5f4"] },
    })
    expect(explained?.idea).toBe("Something of theirs is there for the taking.")
    expect(explained?.answer).toBe(
      "Rook takes on d5 (Rxd5): it takes their knight and Stockfish has you winning a piece.",
    )
    expect(explained?.why).toBeNull()
  })
})
