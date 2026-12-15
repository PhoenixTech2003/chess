import { describe, expect, test } from "bun:test"
import { Chess } from "chess.js"
import {
  answerChecker,
  askFacts,
  askLine,
  asksAboutMove,
  describePosition,
  moveInQuestion,
  moveWords,
  scoreWords,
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
      "Black's queen from d8 to g5 (Qg5): it attacks White's knight on e5 and pawn on g2, which can be won",
    )
  })

  test("a king never counts as taking a defended piece", () => {
    const fen = "r1b1kbnr/pppp1ppp/2n5/4p3/2B1P2q/5Q2/PPPP1PPP/RNB1K1NR w KQkq - 3 4"
    expect(moveWords(move(fen, "Qxf7+"))).not.toContain("queen on f7")
  })
})

describe("scores", () => {
  test("from White's side, in words", () => {
    expect(whiteScore({ cp: 120 }, "8/8/8/8/8/8/8/K6k b - - 0 1")).toEqual({ cp: -120 })
    expect(scoreWords({ cp: -120 })).toBe("Black is better (-1.2)")
    expect(scoreWords({ mate: 2 })).toBe("White can force checkmate in 2 moves")
    expect(scoreWords({ cp: 10 })).toBe("about equal (+0.1)")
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
  const check = answerChecker(SCHOLAR, lines)

  test("passes what the facts say", () => {
    expect(check("The queen from h5 takes the pawn on f7, checkmate in 1 (Qxf7#).")).toEqual([])
    expect(check("[A]")).toEqual([])
  })

  test("refuses invented pieces, squares, moves, lines and mates", () => {
    expect(check("The rook on h5 is strong.")).toEqual(["no rook on h5"])
    expect(check("Then go to a6.")).toEqual(["square a6 isn't in the facts"])
    expect(check("Bxf7+ wins too.")).toEqual(["move Bxf7+ isn't in any line"])
    expect(check("See [C].")).toEqual(["no line [C]"])
    expect(check("It's mate in 3.")).toEqual(["no mate in 3"])
  })

  test("the facts carry the lines and no FEN", () => {
    const facts = askFacts({ fen: SCHOLAR, lines })
    expect(facts).toContain(
      "Line [A], Stockfish's best. Stockfish's verdict: White can force checkmate in 1 move.",
    )
    expect(facts).not.toContain(SCHOLAR.split(" ")[0])
  })
})

describe("splitSentences", () => {
  test("keeps an unfinished sentence back until the end", () => {
    expect(splitSentences("One. Two\n[A]\nThr", false)).toEqual({
      whole: ["One. ", "Two\n", "[A]\n"],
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
