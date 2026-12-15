import { describe, expect, test } from "bun:test"
import { type AskInput, askBoard, askFacts, playLine } from "@chess/game"
import { answerQuestion, linesFor, parseAskInput } from "./ask"

const fen = "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4"
const retry: AskInput = {
  mode: "retry",
  fen,
  you: "w",
  selected: "h5",
  exercise: { status: "solving", hint: 2, expected: "h5f7", original: "c4f7" },
  question: "Which piece is selected?",
}
const noSearch = async () => {
  throw new Error("Unexpected analysis")
}

describe("Ask Iris IPC", () => {
  test("keeps the displayed retry and validates the moves separately", () => {
    expect(parseAskInput(retry)).toEqual(retry)
    expect(parseAskInput({ ...retry, selected: "a9" })).toBeNull()
    expect(parseAskInput({ ...retry, selected: "e3" })).toBeNull()
    expect(
      parseAskInput({ ...retry, exercise: { ...retry.exercise, expected: "h5h8" } }),
    ).toBeNull()
    expect(parseAskInput({ ...retry, recent: { start: fen, moves: ["h5f7"] } })).toBeNull()
    expect(parseAskInput({ ...retry, notes: [{ from: "b3", to: "x2" }] })).toBeNull()
  })

  test("accepts a solved retry with the original move from its starting position", () => {
    const solved: AskInput = {
      ...retry,
      ...askBoard(fen, playLine(fen, ["h5f7"])),
      selected: null,
      exercise: { status: "solved", hint: 0, original: "c4f7" },
    }
    expect(parseAskInput(solved)).toEqual(solved)
  })
})

describe("Ask Iris analysis", () => {
  test("keeps simple questions and hints free of solution boards", async () => {
    for (const question of [retry.question, "Can I have a hint?"]) {
      const answer = await answerQuestion({ ...retry, question, model: null, search: noSearch })
      expect(answer.lines).toEqual([])
      expect(answer.text).not.toContain("Qxf7")
    }
    const facts = askFacts({ ...retry, lines: [] })
    expect(facts).toContain("Bxf7+")
    expect(facts).toContain("White's queen on h5")
    expect(facts).not.toContain("Qxf7")
  })

  test("compares an undone attempt from the live position", async () => {
    const input: AskInput = {
      mode: "puzzle",
      fen,
      exercise: { status: "solving", hint: 0, attempt: "c4f7", expected: "h5f7" },
      question: "Why was my last try wrong?",
    }
    const searched: string[] = []
    const lines = await linesFor(input, async (start) => {
      searched.push(start)
      return start === fen ? [{ pv: ["h5f7"], score: { mate: 1 } }] : []
    })
    expect(searched).toEqual([fen, askBoard(fen, playLine(fen, ["c4f7"])).fen])
    expect(lines[1]?.uci).toEqual(["c4f7"])
    expect(askFacts({ ...input, lines })).toContain("Last incorrect try (undone): Bxf7+")
  })

  test("analyses a drawn arrow even outside the top lines", async () => {
    const lines = await linesFor(
      {
        mode: "game",
        fen,
        notes: [{ from: "c4", to: "f7" }],
        question: "What if I follow my arrow?",
      },
      async () => [],
    )
    expect(lines[0]).toMatchObject({ kind: "asked", uci: ["c4f7"] })
  })
})
