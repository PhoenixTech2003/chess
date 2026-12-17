import { describe, expect, test } from "bun:test"
import { Chess } from "chess.js"
import {
  answerChecker,
  askAnalysis,
  askBoard,
  askDiagram,
  askFacts,
  askLine,
  asksAboutMove,
  boardContext,
  describePosition,
  moveInQuestion,
  moveWords,
  playLine,
  questionDetail,
  scoreWords,
  selectedPiece,
  splitSentences,
  threatFen,
  whiteScore,
} from "./ask"

const SCHOLAR = "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4"
const move = (fen: string, san: string) => {
  const chess = new Chess(fen)
  return chess.move(san)
}

describe("describePosition", () => {
  test("lists every piece in words, with no FEN", () => {
    const text = describePosition("6k1/5ppp/8/8/8/8/5PPP/1R4K1 w - - 0 1")
    expect(text).toBe(
      [
        "White is to move.",
        "White: king g1; rook b1; pawns f2, g2 and h2.",
        "Black: king g8; pawns f7, g7 and h7.",
        "White is up 5 pawns' worth in material.",
      ].join("\n"),
    )
  })
})

describe("moveWords", () => {
  test("names the piece, the capture and the mate", () => {
    expect(moveWords(move(SCHOLAR, "Qxf7#"))).toBe(
      "White's queen from h5 takes Black's pawn on f7, checkmate (Qxf7#)",
    )
  })

  test("says what a move attacks and what it leaves hanging", () => {
    const fen = "r1bqkbnr/pppp1ppp/8/4p3/2BnP3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4"
    const after = move(fen, "Nxe5").after
    expect(moveWords(move(after, "Qg5"))).toBe(
      "Black's queen from d8 to g5 (Qg5): it attacks White's knight on e5 and pawn on g2",
    )
  })

  test("a king never counts as taking a defended piece", () => {
    const fen = "r1b1kbnr/pppp1ppp/2n5/4p3/2B1P2q/5Q2/PPPP1PPP/RNB1K1NR w KQkq - 3 4"
    const words = moveWords(move(fen, "Qxf7+"))
    expect(words).not.toContain("queen on f7")
    expect(words).not.toContain("pawn on e4")
  })
})

describe("scores", () => {
  test("from White's side, in words", () => {
    expect(whiteScore({ cp: 120 }, "8/8/8/8/8/8/8/K6k b - - 0 1")).toEqual({ cp: -120 })
    expect(scoreWords({ cp: -120 })).toBe("Black is clearly better")
    expect(scoreWords({ mate: 2 })).toBe("White can force checkmate in 2 moves")
    expect(scoreWords({ cp: 10 })).toBe("it's about equal")
  })
})

describe("askLine", () => {
  test("plays out a trade instead of stopping halfway", () => {
    const fen = "r2q1rk1/pp2bppp/2n1bn2/2pp4/3P4/2PBPN2/PP1N1PPP/R1BQK2R w KQ - 0 9"
    const line = askLine({
      label: "A",
      kind: "best",
      fen,
      uci: ["a2a3", "f8e8", "e1g1", "d8d7", "b2b3", "c5d4", "e3d4", "e7d6"],
      score: { cp: 90 },
      plies: 6,
    })
    expect(line.san).toEqual(["a3", "Re8", "O-O", "Qd7", "b3", "cxd4", "exd4"])
  })
})

describe("moveInQuestion", () => {
  const fen = "r1bqkbnr/pppp1ppp/8/4p3/2BnP3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4"
  test("finds SAN, UCI and words", () => {
    expect(moveInQuestion(fen, "What if I play Nxe5?")?.san).toBe("Nxe5")
    expect(moveInQuestion(fen, "and f3e5")?.san).toBe("Nxe5")
    expect(moveInQuestion(fen, "can my knight take on e5")?.san).toBe("Nxe5")
    expect(moveInQuestion(fen, "why is it bad")).toBeNull()
  })
})

describe("threatFen", () => {
  test("hands the move to the other side, unless someone is in check", () => {
    expect(threatFen(SCHOLAR)).toBe(
      "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 4 4",
    )
    expect(threatFen("4k3/8/8/8/8/8/8/4K2R b - - 0 1")).not.toBeNull()
    expect(threatFen("4k3/8/8/8/8/8/8/4RK2 b - - 0 1")).toBeNull()
  })
})

describe("answerChecker", () => {
  const lines = [
    askLine({ label: "A", kind: "best", fen: SCHOLAR, uci: ["h5f7"], score: { mate: 1 } }),
  ]
  const check = answerChecker({ fen: SCHOLAR, mode: "review" }, lines)

  test("passes what the facts say", () => {
    expect(check("The queen from h5 takes the pawn on f7, checkmate in 1 (Qxf7#).")).toEqual([])
  })

  test("knows the pieces the recent moves captured", () => {
    const start = "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3"
    const position = { mode: "review" as const, ...askBoard(start, playLine(start, ["f3e5"])) }
    expect(answerChecker(position, [])("The knight takes the pawn on e5 (Nxe5).")).toEqual([])
  })

  test("refuses invented pieces, squares, moves and mates", () => {
    expect(check("The rook on h5 is strong.")).toEqual(["no rook on h5"])
    expect(check("Then go to a6.")).toEqual(["square a6 isn't in the facts"])
    expect(check("Bxf7+ wins too.")).toEqual(["move Bxf7+ isn't in any line"])
    expect(check("It's mate in 3.")).toEqual(["no mate in 3"])
    expect(check("Mate follows in Line D.")).toEqual(["includes tool syntax or a line label"])
    expect(check("The provided lines show it.")).toEqual(["includes tool syntax or a line label"])
    expect(check("(Qxf7#)\n")).toEqual(["a bare move in brackets"])
    expect(check("Stockfish likes it.")).toEqual(["talks about the engine"])
    expect(check("White is better (+0.6).")).toEqual(["gives a score as a number"])
    expect(check("That wins 2 pawns.")).toEqual([])
  })

  test("the facts carry the lines and no FEN", () => {
    const facts = askFacts({ mode: "review", fen: SCHOLAR, question: "What is best?", lines })
    expect(facts).toContain("Line A (best): White can force checkmate in 1 move.")
    expect(facts).not.toContain(SCHOLAR.split(" ")[0])
  })
})

describe("splitSentences", () => {
  test("keeps an unfinished sentence back until the end", () => {
    expect(splitSentences("One. Two\nThr", false)).toEqual({
      whole: ["One. ", "Two\n"],
      rest: "Thr",
    })
    expect(splitSentences("One. Thr", true).whole).toEqual(["One. ", "Thr"])
  })
})

describe("asksAboutMove", () => {
  test("tells a question about the move from one about the board", () => {
    expect(asksAboutMove("Why was my move bad?")).toBe(true)
    expect(asksAboutMove("What should I have played instead?")).toBe(true)
    expect(asksAboutMove("Is there a mate here?")).toBe(false)
    expect(asksAboutMove("What is Black threatening?")).toBe(false)
  })
})

describe("live board context", () => {
  test("best-move questions revisit the player's decision even after a reply", () => {
    const start = new Chess().fen()
    const moves = playLine(start, ["e2e4", "f7f6", "d2d4"])
    const before = askBoard(start, moves, 1).fen
    const input = {
      ...askBoard(start, moves),
      mode: "game",
      you: "b",
      rating: "pointless",
    } as const
    for (const question of [
      "What's the best move here, and why?",
      "Why was that pointless?",
      "What should I have done?",
    ]) {
      expect(askAnalysis({ ...input, question })).toMatchObject({
        fen: before,
        played: "f7f6",
        improve: true,
      })
    }
    expect(
      askAnalysis({
        ...input,
        question: "Why?",
        history: [{ question: "What was better?", answer: "Play e5." }],
      }).fen,
    ).toBe(before)
    expect(askAnalysis({ ...input, question: "What's best now?" }).fen).toBe(input.fen)
  })

  test("an opponent's mistake and explicit reply questions stay on the displayed board", () => {
    const input = {
      ...askBoard(SCHOLAR, playLine(SCHOLAR, ["c4f7"])),
      mode: "review",
      rating: "mistake",
      you: "w",
    } as const
    for (const question of [
      "What is Black's best move?",
      "What's the best reply?",
      "What is the threat?",
      "What's best for this piece?",
    ]) {
      expect(askAnalysis({ ...input, question }).fen).toBe(input.fen)
    }
    expect(askAnalysis({ ...input, you: "b", question: "What's best here?" }).fen).toBe(input.fen)
  })

  test("a replay sees only moves through its cursor, even after a reply", () => {
    const fen = new Chess().fen()
    const moves = playLine(fen, ["e2e4", "e7e5", "g1f3"])
    const board = askBoard(fen, moves, 2)
    expect(moves[1]?.after).toBe(board.fen)
    expect(board.recent.moves).toEqual(["e2e4", "e7e5"])
    const input = { ...board, mode: "game", you: "w", orientation: "b", replay: true } as const
    expect(askAnalysis({ ...input, question: "Why was my move bad?" })).toEqual({
      fen,
      played: "e2e4",
    })
    expect(askAnalysis({ ...input, question: "What is best here?" })).toEqual({
      fen: board.fen,
      played: null,
    })
    const context = boardContext(input, "analysis")
    expect(context).toContain("Black is at the bottom")
    expect(context).toContain("Recent moves: e4 e5.")
    expect(context).not.toContain("Nf3")
  })

  test("checks the selected piece and marked squares outside the top lines", () => {
    const position = {
      mode: "review",
      fen: SCHOLAR,
      selected: "h5",
      notes: [
        { from: "a6", to: "a6" },
        { from: "h5", to: "f7" },
      ],
    } as const
    const piece = selectedPiece(position)
    expect(piece?.description).toContain("Black's knight on f6")
    expect(piece?.description).toContain("Qxf7#")
    expect(boardContext(position, "piece")).toContain("player circled a6")
    const check = answerChecker(position, [])
    expect(check("The queen on h5 can play Qxf7#.")).toEqual([])
    expect(check("You marked a6.")).toEqual([])
    expect(check("The knight on h5 can play Nf7.").length).toBeGreaterThan(0)
  })

  test("can inspect the other side without changing the side to move", () => {
    const selected = selectedPiece({ fen: SCHOLAR, selected: "c6" })
    expect(selected?.name).toBe("Black's knight on c6")
    expect(selected?.moves).toEqual([])
    expect(selected?.description).toContain("isn't this piece's turn")
  })
})

describe("Iris diagrams", () => {
  test("recognizes requests to draw instead of describing the player's marks", () => {
    expect(questionDetail("Which square did I circle and where does my arrow point?")).toBe(
      "identity",
    )
    expect(questionDetail("Draw an arrow to show the threat.")).toBe("analysis")
    expect(questionDetail("Circle the winning square.")).toBe("analysis")
  })

  test("checks arrows at the requested position and removes duplicate marks", () => {
    const line = askLine({
      label: "A",
      kind: "best",
      fen: SCHOLAR,
      uci: ["h5f7"],
      score: { mate: 1 },
    })
    const attack = { from: "f7", to: "e8" } as const
    const move = { from: "h5", to: "f7" } as const
    const arrows = [move, attack, attack, { from: "h1", to: "h7" }] as const
    expect(askDiagram(line, 0, arrows, [])?.notes).toEqual([move])
    expect(askDiagram(line, 1, arrows, ["f7", "f7"])?.notes).toEqual([
      move,
      attack,
      { from: "f7", to: "f7" },
    ])
    expect(askDiagram(line, 2, [], [])).toBeNull()
    const many = askDiagram(line, 1, [move, attack], ["a1", "b1", "c1", "d1", "e1"])
    expect(many?.notes).toHaveLength(6)
  })
})
