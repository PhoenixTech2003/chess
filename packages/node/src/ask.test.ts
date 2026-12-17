import { describe, expect, test } from "bun:test"
import {
  type AskInput,
  type AskUpdate,
  askBoard,
  askFacts,
  askLine,
  askTranscript,
  playLine,
} from "@chess/game"
import { MockLanguageModelV4, simulateReadableStream } from "ai/test"
import { answerQuestion, linesFor, namedLines, parseAskInput } from "./ask"

const fen = "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4"
const missedMate: AskInput = {
  mode: "review",
  ...askBoard(fen, playLine(fen, ["c4f7"])),
  you: "w",
  rating: "blunder",
  reviewBest: "h5f7",
  question: "What's the best move here, and why?",
}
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
  test("checks the review recommendation before the blunder", () => {
    expect(parseAskInput(missedMate)).toEqual(missedMate)
    expect(parseAskInput({ ...missedMate, reviewBest: "e8e7" })).toBeNull()
  })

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
  test("explains the missed mate from the player's turn and shows it first", async () => {
    const searched: string[] = []
    const answer = await answerQuestion({
      ...missedMate,
      model: null,
      search: async (start) => {
        searched.push(start)
        return start === fen
          ? [{ pv: ["h5f7"], score: { mate: 1 } }]
          : [{ pv: ["e8e7"], score: { cp: 100 } }]
      },
    })
    expect(searched).toEqual([fen, missedMate.fen])
    expect(answer.parts[1]).toMatchObject({ line: { fen, san: ["Qxf7#"] }, step: 0 })
    const facts = askFacts({ ...missedMate, lines: answer.lines })
    expect(facts).toContain("White is to move.")
    expect(facts).toContain("White played Bxf7+. Lead with Qxf7#")
    expect(facts).toContain("Best reply to Bxf7+")
    expect(facts).not.toContain("best reply first")
  })

  test("keeps the review's recommendation when the chat search prefers another move", async () => {
    const input: AskInput = {
      ...missedMate,
      ...askBoard(fen, playLine(fen, ["g1f3"])),
      reviewBest: "c4f7",
      question: "What was the best move instead of Nf3, and why?",
    }
    const lines = await linesFor(input, async (start) =>
      start === fen
        ? [{ pv: ["h5f7"], score: { mate: 1 } }]
        : [{ pv: ["e8e7"], score: { cp: 100 } }],
    )
    expect(lines[0]).toMatchObject({ kind: "best", fen, san: ["Bxf7+", "Ke7"] })
    expect(lines[1]).toMatchObject({ kind: "played", fen, san: ["Nf3", "Ke7"] })
  })

  test("keeps simple questions and hints free of solution boards", async () => {
    for (const question of [retry.question, "Can I have a hint?"]) {
      const answer = await answerQuestion({ ...retry, question, model: null, search: noSearch })
      expect(answer.lines).toEqual([])
      expect(askTranscript(answer.parts)).not.toContain("Qxf7")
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

const analysis: AskInput = {
  mode: "review",
  fen,
  question: "Show me the checkmate. Circle the winning square.",
}
const search = async () => [
  { pv: ["h5f7"], score: { mate: 1 } },
  { pv: ["c4f7", "e8e7"], score: { cp: 20 } },
  { pv: ["g1f3"], score: { cp: 10 } },
]
const mate = {
  line: "A",
  step: 1,
  explanation: "The queen on f7 delivers checkmate.",
  arrows: [{ from: "c4", to: "f7" }],
  highlights: ["f7"],
}

function reply(...parts: (string | object)[]) {
  const chunks = parts.map((part, index) => {
    const id = String(index)
    if (typeof part === "string")
      return [
        { type: "text-start", id },
        { type: "text-delta", id, delta: part },
        { type: "text-end", id },
      ] as const
    const json = JSON.stringify(part)
    const half = json.indexOf(". ") + 2
    return [
      { type: "tool-input-start", id, toolName: "showBoard" },
      { type: "tool-input-delta", id, delta: json.slice(0, half) },
      { type: "tool-input-delta", id, delta: json.slice(half) },
      { type: "tool-input-end", id },
      {
        type: "tool-call",
        toolCallId: id,
        toolName: "showBoard",
        input: JSON.stringify(part),
      },
    ] as const
  })
  return new MockLanguageModelV4({
    doStream: {
      stream: simulateReadableStream({
        chunks: [
          ...chunks.flat(),
          {
            type: "finish" as const,
            finishReason: { unified: "stop" as const, raw: "stop" },
            usage: {
              inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
              outputTokens: { total: 1, text: 1, reasoning: 0 },
            },
          },
        ],
      }),
    },
  })
}

describe("showBoard", () => {
  test("streams two verified diagrams with checked explanations, in order", async () => {
    const model = reply(
      "You have two options.",
      {
        ...mate,
        comparison: {
          ...mate,
          line: "B",
          step: 0,
          explanation: "The rook on h5 wins. The bishop takes on f7.",
          arrows: [],
        },
      },
      mate,
      { ...mate, line: "C" },
    )
    const updates: string[] = []
    const result = await answerQuestion(
      { ...analysis, question: "Compare my options on two mini boards.", search, model },
      (update) => updates.push(askTranscript(update.parts)),
    )
    expect(model.doStreamCalls[0]?.tools?.[0]).toMatchObject({
      name: "showBoard",
      inputSchema: { required: expect.arrayContaining(["comparison"]) },
    })
    expect(result.parts).toMatchObject([
      { text: expect.stringContaining(mate.explanation) },
      {
        line: result.lines[0],
        step: 1,
        notes: [
          { from: "c4", to: "f7" },
          { from: "f7", to: "f7" },
        ],
      },
      { text: expect.stringContaining("The bishop takes on f7.") },
      { line: result.lines[1], step: 0 },
    ])
    expect(result.dropped).toBe(1)
    expect(updates.at(-1)).toContain("Qxf7#")
    expect(updates.join("")).not.toContain("rook on h5")
    expect(updates.at(-1)).toContain("Bxf7+ Ke7")
  })

  test("a single board keeps the chosen variation even if its explanation is rejected", async () => {
    const model = reply({ ...mate, line: "B", explanation: "The rook on h5 wins." })
    const result = await answerQuestion({ ...analysis, search, model })
    expect(result.dropped).toBe(1)
    const transcript = askTranscript(result.parts)
    expect(result.parts[1]).toMatchObject({ line: result.lines[1], step: 1 })
    expect(transcript).toContain("Bxf7+")
    expect(transcript).toContain("step 1")
    expect(transcript).toContain("Circled f7.")
    expect(transcript).not.toContain("rook on h5")
  })

  test("rejects invented lines, invalid steps and malformed annotations", async () => {
    const model = reply(
      "Look at f7.",
      { ...mate, line: "Z" },
      { ...mate, step: 2 },
      { ...mate, step: -1 },
      { ...mate, highlights: ["z9"] },
      { ...mate, arrows: [{ from: "a1", to: "h0" }] },
    )
    const result = await answerQuestion({ ...analysis, search, model })
    expect(result.parts).toEqual([{ text: "Look at f7." }])
  })

  test("never offers boards for factual questions or puzzle hints", async () => {
    const model = reply("White's queen is selected.")
    await answerQuestion({ ...retry, model, search: noSearch })
    expect(model.doStreamCalls[0]?.tools).toBeUndefined()
    const hint = await answerQuestion({
      ...retry,
      model,
      search: noSearch,
      question: "Show me a hint without giving away the solution.",
    })
    expect(model.doStreamCalls.length).toBe(1)
    expect(hint.parts).toHaveLength(1)
    expect(askTranscript(hint.parts)).not.toContain("Qxf7")
  })

  test("allows text alone and keeps tool syntax out of chat", async () => {
    const result = await answerQuestion({
      ...analysis,
      question: "Who is winning?",
      search,
      model: reply("White is winning. showBoard{line:A}. [A]"),
    })
    expect(askTranscript(result.parts).trim()).toBe("White is winning.")
    const written = await answerQuestion({ ...analysis, search, model: null })
    expect(written.parts[1]).toMatchObject({ line: written.lines[0], step: 0, notes: [] })
  })
})

describe("showBoard streaming", () => {
  test("explanation sentences appear before the board and only once", async () => {
    const explanation = "The queen takes on f7. That is checkmate."
    const updates: AskUpdate[] = []
    const answer = await answerQuestion(
      { ...analysis, search, model: reply({ ...mate, explanation }) },
      (update) => updates.push(update),
    )
    const early = updates.find(
      (update) => update.parts.length && !update.parts.some((p) => "line" in p),
    )
    expect(early?.parts).toEqual([{ text: "The queen takes on f7. " }])
    expect(answer.parts).toMatchObject([{ text: explanation }, { line: answer.lines[0], step: 1 }])
  })
})

describe("Ask Iris fallback", () => {
  test("shows the improvement first even when Iris names the blunder first", async () => {
    const answer = await answerQuestion({
      ...missedMate,
      model: reply("Instead of Bxf7+, play Qxf7# for checkmate."),
      local: true,
      search: async (start) => (start === fen ? search() : [{ pv: ["e8e7"], score: { cp: 100 } }]),
    })
    expect(answer.parts.slice(1)).toMatchObject([
      { line: { san: ["Qxf7#"] } },
      { line: { san: ["Bxf7+", "Ke7"] } },
    ])
  })

  test("a call with too many marks still shows its board", async () => {
    const arrows = [...Array(5)].map(() => ({ from: "h5", to: "f7" }))
    const highlights = ["a1", "b1", "c1", "d1", "e1", "f1"]
    const answer = await answerQuestion({
      ...analysis,
      model: reply({ ...mate, arrows, highlights }),
      search,
    })
    expect(answer.parts[1]).toMatchObject({ line: answer.lines[0], step: 1 })
  })

  test("the written answer follows the move the person asked about", async () => {
    const answer = await answerQuestion({
      ...analysis,
      question: "What happens if I play Nc3?",
      model: null,
      search: async (at: string) =>
        at === fen ? search() : [{ pv: ["f6e4"], score: { cp: -50 } }],
    })
    const asked = answer.lines.find((line) => line.kind === "asked")
    expect(answer.parts[1]).toMatchObject({ line: asked })
    expect(askTranscript(answer.parts)).toContain("the best reply is")
  })

  test("the local fallback reuses the search and writes words, then the named board", async () => {
    const remote = reply("The rook on h5 wins.")
    const words = "The bishop takes on f7 (Bxf7+), but the queen mates (Qxf7#)."
    const local = reply(words)
    let searches = 0
    const answer = await answerQuestion({
      ...analysis,
      model: remote,
      providerOptions: { deepseek: { thinking: { type: "disabled" } } },
      fallbackModel: async () => local,
      search: () => {
        searches++
        return search()
      },
    })
    expect(searches).toBe(1)
    expect(remote.doStreamCalls[0]?.tools).toHaveLength(1)
    expect(local.doStreamCalls[0]?.tools).toBeUndefined()
    expect(local.doStreamCalls[0]?.providerOptions?.deepseek).toBeUndefined()
    // Boards follow the words, in the order Iris named them.
    expect(answer.parts).toMatchObject([
      { text: words },
      { line: answer.lines[1], step: 0 },
      { line: answer.lines[0], step: 0 },
    ])
    expect(answer.dropped).toBe(0)
  })

  test("local Gemma never gets the tool, even as the first model", async () => {
    const model = reply("Take with the queen.")
    const answer = await answerQuestion({ ...analysis, model, local: true, search })
    expect(model.doStreamCalls[0]?.tools).toBeUndefined()
    expect(answer.parts).toMatchObject([
      { text: "Take with the queen." },
      { line: answer.lines[0] },
    ])
  })

  test("a successful answer never starts the local model", async () => {
    const answer = await answerQuestion({
      ...analysis,
      model: reply(mate),
      fallbackModel: async () => {
        throw new Error("Unexpected retry")
      },
      search,
    })
    expect(answer.parts[1]).toMatchObject({ line: answer.lines[0] })
  })

  test("keeps the written answer if neither model answers", async () => {
    const answer = await answerQuestion({
      ...analysis,
      model: reply(),
      fallbackModel: async () => null,
      search,
    })
    expect(askTranscript(answer.parts)).toContain("The key move")
    expect(answer.parts[1]).toMatchObject({ line: answer.lines[0] })
  })
})

describe("namedLines", () => {
  const start = "r1bqkbnr/pppp1ppp/8/4p3/2BnP3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4"
  const line = (label: string, kind: "best" | "asked", uci: string[]) =>
    askLine({ label, kind, fen: start, uci, score: { cp: 0 } })
  const best = line("A", "best", ["f3d4", "e5d4"])
  const castle = line("B", "best", ["e1g1", "d4f3"])
  const asked = line("C", "asked", ["f3e5", "d8g5", "e1g1", "g5e5"])

  test("orders boards by first mention and skips continuations", () => {
    const lines = [best, castle, asked]
    expect(namedLines("Nxe5. Black replies with Qg5. Then O-O Qxe5.", lines)).toEqual([asked])
    expect(namedLines("Nxe5 loses a pawn; Nxd4 was better.", lines)).toEqual([asked, best])
    expect(namedLines("Bxf7+ is tempting.", lines)).toEqual([])
  })
})
