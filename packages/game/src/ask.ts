import { Chess, type Color, type Move, type PieceSymbol, type Square } from "chess.js"
import type { BoardNote } from "./pieces"
import type { PuzzleStatus } from "./puzzles"
import type { MoveRating, Score } from "./review"
import { parseUciMove } from "./uci"

/**
 * Asking the coach about a position. Stockfish and chess.js work out every fact; the language
 * model only puts them into words. It never sees a FEN: the board is listed piece by piece and
 * each line is spelled out move by move, so it has nothing to decode and nothing to guess.
 * Its answer is then checked against the same facts, sentence by sentence.
 */

/** A line the answer can show on a board by writing its label, like [A]. */
export type AskLine = {
  label: string
  /** Stockfish's own choices, the move played, a move the person asked about, or the threat. */
  kind: "best" | "played" | "asked" | "threat" | "solution"
  /** The position the line starts from. */
  fen: string
  uci: string[]
  san: string[]
  /** Stockfish's score at the end of its search, from White's side. */
  score: Score
}

export type AskTurn = { question: string; answer: string }

export type AskPosition = {
  mode: "game" | "review" | "retry" | "puzzle"
  fen: string
  you?: Color | null
  orientation?: Color
  selected?: Square | null
  replay?: boolean
  thinking?: boolean
  recent?: { start: string; moves: string[] }
  rating?: MoveRating
  arrow?: BoardNote | null
  notes?: readonly BoardNote[]
  exercise?: {
    status: PuzzleStatus
    hint: number
    themes?: string[]
    original?: string
    attempt?: string
    expected?: string
  }
}

export function askBoard(start: string, moves: readonly Move[], ply = moves.length) {
  const recent = moves.slice(Math.max(0, ply - 8), ply)
  return {
    fen: recent.at(-1)?.after ?? start,
    recent: { start: recent[0]?.before ?? start, moves: recent.map((move) => move.lan) },
  }
}

export type AskInput = AskPosition & {
  question: string
  history?: readonly AskTurn[]
}

/** Lines appear first; the text grows with checked sentences; `done` marks the final answer. */
export type AskUpdate = {
  lines: AskLine[]
  text: string
  done: boolean
  /** Sentences the checker refused. */
  dropped: number
  /** The model's unchecked words, on the final update only: for evals, never shown. */
  raw?: string
}

const NAME: Record<PieceSymbol, string> = {
  k: "king",
  q: "queen",
  r: "rook",
  b: "bishop",
  n: "knight",
  p: "pawn",
}
const PLURAL: Record<PieceSymbol, string> = {
  k: "king",
  q: "queens",
  r: "rooks",
  b: "bishops",
  n: "knights",
  p: "pawns",
}
const ORDER: PieceSymbol[] = ["k", "q", "r", "b", "n", "p"]
const VALUE: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }
const SIDE: Record<Color, string> = { w: "White", b: "Black" }
const other = (color: Color): Color => (color === "w" ? "b" : "w")

/** The longest stretch of a line the model is told about and the board shows. */
export const ASK_PLIES = 6

/** Turns a score for the side to move in `fen` into White's view. */
export function whiteScore(score: Score, fen: string): Score {
  if (fen.split(" ")[1] === "w") return score
  return "cp" in score ? { cp: -score.cp } : { mate: -score.mate }
}

/** The same position with the other side to move, to see what it threatens; null in check. */
export function threatFen(fen: string): string | null {
  const chess = new Chess(fen)
  if (chess.inCheck()) return null
  const parts = fen.split(" ")
  parts[1] = parts[1] === "w" ? "b" : "w"
  parts[3] = "-"
  const flipped = parts.join(" ")
  try {
    return new Chess(flipped).inCheck() ? null : flipped
  } catch {
    return null
  }
}

/** Plays UCI moves from `fen`, keeping the legal start of the line. */
export function playLine(fen: string, uci: readonly string[]): Move[] {
  const chess = new Chess(fen)
  const moves: Move[] = []
  for (const move of uci) {
    try {
      moves.push(chess.move(parseUciMove(move)))
    } catch {
      break
    }
  }
  return moves
}

/** Builds a line from Stockfish's moves, cut to about `plies` (a trade is played out). `score` is for the side to move at
 * `scoredFen` (the start, or after the first move for a played or asked move). */
export function askLine(input: {
  label: string
  kind: AskLine["kind"]
  fen: string
  uci: readonly string[]
  score: Score
  scoredFen?: string
  plies?: number
}): AskLine {
  const all = playLine(input.fen, input.uci)
  // Don't stop in the middle of a trade: run on while the next move takes back on that square.
  const plies = input.plies ?? ASK_PLIES
  let end = Math.min(all.length, plies)
  while (end < plies + 4 && all[end]?.captured && all[end]?.to === all[end - 1]?.to) end++
  const moves = all.slice(0, end)
  return {
    label: input.label,
    kind: input.kind,
    fen: input.fen,
    uci: moves.map((move) => move.lan),
    san: moves.map((move) => move.san),
    score: whiteScore(input.score, input.scoredFen ?? input.fen),
  }
}

/** A move the question names, in SAN ("Qh5", "Nxe5"), UCI ("d1h5") or words ("queen to h5"). */
export function moveInQuestion(fen: string, question: string): Move | null {
  const legal = new Chess(fen).moves({ verbose: true })
  for (const token of question.match(/\b[a-hKQRBNO][\w+#=-]{1,6}/g) ?? []) {
    const clean = token.replace(/[+#!?]+$/, "")
    const found = legal.find(
      (move) => move.san.replace(/[+#]$/, "") === clean || move.lan === clean.toLowerCase(),
    )
    if (found) return found
  }
  const words = /\b(king|queen|rook|bishop|knight|pawn)\b[^.?!]*?\b([a-h][1-8])\b/i.exec(question)
  if (words?.[1] && words[2]) {
    const type = ORDER.find((piece) => NAME[piece] === words[1]?.toLowerCase())
    const matches = legal.filter((move) => move.piece === type && move.to === words[2])
    if (matches.length === 1) return matches[0] ?? null
  }
  return null
}

function materialOf(chess: Chess, color: Color): number {
  let total = 0
  for (const row of chess.board()) {
    for (const piece of row) if (piece?.color === color) total += VALUE[piece.type]
  }
  return total
}

const join = (items: string[]) =>
  items.length <= 1 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`

/** Every piece, side by side: "White: king g1, rooks a1 and f1, pawns f2, g2 and h2." */
export function describePosition(fen: string): string {
  const chess = new Chess(fen)
  const squares: Record<Color, Record<PieceSymbol, Square[]>> = {
    w: { k: [], q: [], r: [], b: [], n: [], p: [] },
    b: { k: [], q: [], r: [], b: [], n: [], p: [] },
  }
  for (const row of chess.board()) {
    for (const piece of row) if (piece) squares[piece.color][piece.type].push(piece.square)
  }
  const side = (color: Color) =>
    `${SIDE[color]}: ${ORDER.filter((type) => squares[color][type].length)
      .map((type) => {
        const list = squares[color][type].sort()
        return `${list.length > 1 ? PLURAL[type] : NAME[type]} ${join(list)}`
      })
      .join("; ")}.`
  const turn = chess.turn()
  const status = chess.isCheckmate()
    ? `${SIDE[turn]} is checkmated.`
    : chess.isStalemate()
      ? "Stalemate."
      : chess.inCheck()
        ? `${SIDE[turn]} is to move and is in check.`
        : `${SIDE[turn]} is to move.`
  const diff = materialOf(chess, "w") - materialOf(chess, "b")
  const material =
    diff === 0
      ? "Material is level."
      : `${SIDE[diff > 0 ? "w" : "b"]} is up ${worth(Math.abs(diff))} in material.`
  return [status, side("w"), side("b"), material].join("\n")
}

function worth(points: number): string {
  if (points === 1) return "a pawn"
  if (points === 3) return "a piece (3 pawns)"
  return `${points} pawns' worth`
}

/** How the game stands, in words a player would use, never a number: "White is winning",
 * "Black can force checkmate in 2 moves", "it's about equal". */
export function scoreWords(score: Score): string {
  if ("mate" in score) {
    if (score.mate === 0) return "it's checkmate"
    const side = SIDE[score.mate > 0 ? "w" : "b"]
    const n = Math.abs(score.mate)
    return `${side} can force checkmate in ${n} move${n === 1 ? "" : "s"}`
  }
  const pawns = score.cp / 100
  const side = SIDE[pawns > 0 ? "w" : "b"]
  const size = Math.abs(pawns)
  if (size < 0.3) return "it's about equal"
  if (size < 1) return `${side} is slightly better`
  if (size < 2.5) return `${side} is clearly better`
  return `${side} is winning`
}

/** One move in words: "Black's knight from c6 takes White's pawn on e5, with check (Nxe5+)". */
export function moveWords(move: Move): string {
  const who = `${SIDE[move.color]}'s`
  let text: string
  if (move.isKingsideCastle()) text = `${SIDE[move.color]} castles kingside`
  else if (move.isQueensideCastle()) text = `${SIDE[move.color]} castles queenside`
  else {
    const piece = `${who} ${NAME[move.piece]} from ${move.from}`
    text = move.captured
      ? `${piece} takes ${SIDE[other(move.color)]}'s ${NAME[move.captured]} on ${move.to}`
      : `${piece} to ${move.to}`
    if (move.promotion) text += ` and becomes a ${NAME[move.promotion]}`
  }
  if (move.san.endsWith("#")) text += ", checkmate"
  else if (move.san.endsWith("+")) text += ", with check"
  return `${text} (${move.san})${moveIdea(move)}`
}

/** Pieces of `color`'s that hang in `chess`: attacked and undefended, or attacked by something
 * worth less. */
function loose(chess: Chess, color: Color): Set<Square> {
  const found = new Set<Square>()
  for (const row of chess.board()) {
    for (const piece of row) {
      if (!piece || piece.color !== color || piece.type === "k") continue
      const attackers = chess.attackers(piece.square, other(color))
      if (!attackers.length) continue
      const defended = chess.attackers(piece.square, color).length > 0
      // A king can only take what nothing defends, so it never counts as the cheaper attacker.
      const cheaper = attackers.some((at) => {
        const type = chess.get(at)?.type
        return type !== undefined && type !== "k" && VALUE[type] < VALUE[piece.type]
      })
      if (!defended || cheaper) found.add(piece.square)
    }
  }
  return found
}

/** What a move does beyond where it goes, worked out by chess.js: what it now attacks, and
 * which of the mover's pieces it leaves hanging. Empty when there's nothing to say. With `you`,
 * it's said from that side ("your knight", "their pawn") and names no square. */
export function moveIdea(move: Move, you?: Color): string {
  if (move.san.endsWith("#")) return ""
  const before = new Chess(move.before)
  const after = new Chess(move.after)
  const them = other(move.color)
  const owner = (color: Color) => (you ? (color === you ? "your" : "their") : `${SIDE[color]}'s`)
  const named = (chess: Chess, square: Square) =>
    `${NAME[chess.get(square)?.type ?? "p"]}${you ? "" : ` on ${square}`}`
  const hit = [...loose(after, them)]
    .filter((square) => after.attackers(square, move.color).includes(move.to))
    .map((square) => named(after, square))
  const wasLoose = loose(before, move.color)
  const replies = after.inCheck() ? after.moves({ verbose: true }) : null
  const left = [...loose(after, move.color)]
    .filter((square) => !replies || replies.some((reply) => reply.to === square))
    .filter((square) => !wasLoose.has(square) || square === move.to)
    .map((square) => named(after, square))
  const ideas = [
    ...(hit.length ? [`it attacks ${owner(them)} ${join(hit)}, which can be won`] : []),
    ...(left.length ? [`it leaves ${owner(move.color)} ${join(left)} open to capture`] : []),
  ]
  return ideas.length ? `: ${ideas.join("; ")}` : ""
}

/** Whether the piece a move just moved can be taken for free (or by something cheaper). */
export function leftLoose(move: Move): boolean {
  return loose(new Chess(move.after), move.color).has(move.to)
}

/** A move said to a player, with no squares or notation: "their knight takes your pawn, with
 * check: it attacks your rook and queen, which can be won". */
export function spokenMove(move: Move, you: Color): string {
  const owner = (color: Color) => (color === you ? "your" : "their")
  let text: string
  if (move.isKingsideCastle() || move.isQueensideCastle()) {
    text = move.color === you ? "you castle" : "they castle"
  } else {
    text = `${owner(move.color)} ${NAME[move.piece]} ${
      move.captured ? `takes ${owner(other(move.color))} ${NAME[move.captured]}` : "moves"
    }`
    if (move.promotion) text += ` and becomes a ${NAME[move.promotion]}`
  }
  if (move.san.endsWith("#")) text += ", checkmate"
  else if (move.san.endsWith("+")) text += ", with check"
  return `${text}${moveIdea(move, you)}`
}

/** What each side has, said to a player: "You have: king, queen, 2 rooks and 6 pawns." */
export function spokenPieces(fen: string, you: Color): string {
  const chess = new Chess(fen)
  const count = (color: Color) =>
    join(
      ORDER.flatMap((type) => {
        let n = 0
        for (const row of chess.board()) {
          for (const piece of row) if (piece?.color === color && piece.type === type) n++
        }
        if (!n) return []
        return [n === 1 ? NAME[type] : `${n} ${PLURAL[type]}`]
      }),
    )
  return `You have: ${count(you)}. They have: ${count(other(you))}.`
}

const KIND: Record<AskLine["kind"], string> = {
  best: "a good option",
  solution: "the solution accepted by the exercise",
  played: "the move that was played, then the best play after it",
  asked: "the move asked about, then the best play after it",
  threat: "the threat",
}

/** A line in words, one move per row, and how the material stands at its end. */
export function describeLine(line: AskLine, rank?: number): string {
  const moves = playLine(line.fen, line.uci)
  const first = moves[0]
  const title =
    line.kind === "threat" && first
      ? `${SIDE[first.color]}'s threat if ${SIDE[other(first.color)]} does nothing to stop it. ${SIDE[first.color]} starts this line with ${first.san}`
      : line.kind === "best" && rank !== undefined
        ? (["the best move", "the second-best move", "the third-best move"][rank] ?? KIND.best)
        : KIND[line.kind]
  const start = new Chess(line.fen)
  const end = new Chess(line.fen)
  for (const move of moves) end.move(move.san)
  const before = materialOf(start, "w") - materialOf(start, "b")
  const after = materialOf(end, "w") - materialOf(end, "b")
  const gain = after - before
  const result =
    gain === 0
      ? "Material doesn't change."
      : `${SIDE[gain > 0 ? "w" : "b"]} wins ${worth(Math.abs(gain))} in material.`
  return [
    `Line [${line.label}], ${title}. Where it leads: ${scoreWords(line.score)}.`,
    ...moves.map((move) => `  - ${moveWords(move)}.`),
    `  After these moves: ${result}`,
  ].join("\n")
}

export function recentMoves(position: AskPosition): Move[] {
  const { recent } = position
  return recent ? playLine(recent.start, recent.moves) : []
}

export function askAnalysis(input: AskInput) {
  const { fen, exercise, question } = input
  const moves = recentMoves(input)
  const last =
    input.you && /\bmy (?:last )?move\b/i.test(question) && !exercise
      ? moves.findLast((move) => move.color === input.you)
      : moves.at(-1)
  const previous = asksAboutMove(question) && !/\b(piece|select\w*|click\w*)\b/i.test(question)
  if (
    exercise?.original &&
    (/\boriginal\b/i.test(question) || (previous && !exercise.attempt && !last))
  ) {
    return { fen: input.recent?.start ?? fen, played: exercise.original }
  }
  if (exercise?.attempt && (previous || /\b(wrong|attempt|try|tried)\b/i.test(question))) {
    return { fen, played: exercise.attempt }
  }
  if (last && previous) return { fen: last.before, played: last.lan }
  return { fen, played: null }
}

export function selectedPiece({ fen, selected }: Pick<AskPosition, "fen" | "selected">) {
  if (!selected) return null
  const chess = new Chess(fen)
  const piece = chess.get(selected)
  if (!piece) return null
  const name = (square: Square) => {
    const occupant = chess.get(square)
    return occupant ? `${SIDE[occupant.color]}'s ${NAME[occupant.type]} on ${square}` : square
  }
  const attacks = (color: Color) => join(chess.attackers(selected, color).map(name)) || "none"
  const moves = chess.moves({ square: selected, verbose: true })
  const targets = chess
    .board()
    .flat()
    .flatMap((target) =>
      target &&
      target.color !== piece.color &&
      chess.attackers(target.square, piece.color).includes(selected)
        ? [name(target.square)]
        : [],
    )
  const legal =
    piece.color !== chess.turn()
      ? "It isn't this piece's turn."
      : `Legal moves: ${moves.map((m) => m.san).join(", ") || "none"}.`
  return {
    name: name(selected),
    moves,
    description: [
      `Selected piece: ${name(selected)}. ${legal}`,
      `Attacked by: ${attacks(other(piece.color))}. Defended by: ${attacks(piece.color)}.`,
      `Enemy pieces it attacks: ${join(targets) || "none"}.`,
    ].join("\n"),
  }
}

const ACTIVITIES = {
  game: "Playing a game against the computer",
  review: "Reviewing a game",
  retry: "Review exercise: finding a better move instead of the original game move",
  puzzle: "Solving a puzzle",
}

export function questionDetail(question: string) {
  if (/\b(best|should|solve|recommend|what if|why was|what happens)\b/i.test(question))
    return "analysis"
  if (
    /\blegal (?:moves|squares)|\b(?:can|does|is|attacks|defends|protects) (?:it|this piece|the selected|this (?:knight|queen|bishop|rook|pawn|king))\b/i.test(
      question,
    )
  )
    return "piece"
  if (
    /\b(select(ed|ing)?|click(ed)?|marked|arrow|circled?|whose turn|which side|what (?:color|colour|piece)|what am i|what did i (?:try|play)|what was (?:the|my) last|which piece|what is on)\b/i.test(
      question,
    )
  )
    return "identity"
  return "analysis"
}

export function boardContext(
  input: AskPosition,
  detail: "identity" | "piece" | "analysis",
): string {
  const { mode, you, exercise, orientation, arrow, fen } = input
  const moves = recentMoves(input)
  const last = moves.at(-1)
  const move = (uci: string, start = fen) => playLine(start, [uci])[0]?.san
  const piece = selectedPiece(input)
  return [
    you && `The person you're helping plays ${SIDE[you]}.`,
    orientation && `${SIDE[orientation]} is at the bottom.`,
    input.thinking && "The opponent is thinking.",
    last && `Recent moves: ${moves.map((m) => m.san).join(" ")}. Last move: ${moveWords(last)}.`,
    input.rating && `Review rating of the game move: ${input.rating}.`,
    arrow && `A hint arrow points from ${arrow.from} to ${arrow.to}.`,
    ...(input.notes?.map(({ from, to }) =>
      from === to
        ? `The player circled ${from}.`
        : `The player drew an arrow from ${from} to ${to}.`,
    ) ?? []),
    exercise && `Exercise status: ${exercise.status}. Hint level: ${exercise.hint} of 3.`,
    exercise?.themes?.length && `Puzzle themes: ${exercise.themes.join(", ")}.`,
    exercise?.original &&
      `Original game move to improve on: ${move(exercise.original, input.recent?.start)}.`,
    exercise?.attempt && `Last incorrect try (undone): ${move(exercise.attempt)}.`,
    detail === "analysis" &&
      exercise?.expected &&
      `The exercise accepts ${move(exercise.expected)} as the solution here.`,
    `Activity: ${ACTIVITIES[mode]}${input.replay ? " (looking back at an earlier position)." : "."}`,
    piece && (detail === "identity" ? `Selected piece: ${piece.name}.` : piece.description),
  ]
    .filter(Boolean)
    .join("\n")
}

export function askFacts(input: AskInput & { lines: readonly AskLine[] }): string {
  const { fen, lines } = input
  const analysis = lines.length ? askAnalysis(input) : { fen, played: null }
  const best = lines.filter((line) => line.kind === "best")
  const focus = lines.filter((line) => line.kind !== "best")
  const played = analysis.played && playLine(analysis.fen, [analysis.played])[0]
  return [
    "THE BOARD NOW (these are all the pieces there are):",
    describePosition(fen),
    boardContext(input, questionDetail(input.question)),
    analysis.fen !== fen &&
      "Compare alternatives from before the move under discussion (not the current board):",
    played && `Move under discussion: ${moveWords(played)}.`,
    best[0] && `How the game stands with best play: ${scoreWords(best[0].score)}.`,
    ...focus.map((line) => describeLine(line)),
    ...best.map((line, i) => describeLine(line, i)),
  ]
    .filter(Boolean)
    .join("\n")
}

export const BOARD_SYSTEM = `You are Iris, a friendly chess coach. Answer only the specific question in one or two short sentences. Use the current board, not earlier selections. For "what am I trying to do", state the Activity in plain words. Give the selected piece's color, name and square when asked. Do not suggest a strategy, give away the solution or add line labels. Never mention an engine or computer.`

export const ASK_SYSTEM = `You're Iris, a strong chess player sitting next to your friend, talking through a position with them like a real person would.

How you talk:
- Warm, natural and direct, like a good friend who knows chess. Answer the question straight away; don't open with "Honestly" or "Look at".
- The lines in the facts are what you see in the position: present the ideas as your own. Never mention Stockfish, an engine, a computer, analysis or "the facts".
- Never give a number for who's better (no "+0.5", no "1.2"). Say it in words: "White is slightly better", "Black is winning", "it's about equal".
- "This piece" means the selected piece. Answer questions about the board or activity directly from THE BOARD NOW. Do not suggest a move or show a line for a factual question.
- For move advice, say which move matters and why, in two to four sentences: what it attacks, takes or leaves open to capture, and where it leads. Pick the one or two moves that matter; don't retell a whole line.
- Talk about one or two lines at most, the ones the question is about.

What you can say:
- Explain only captures and attacks explicitly listed for that move. If a threat line ends in mate, give the exact moves to mate and stop.
- Only what the facts give you. THE BOARD NOW lists every piece; never mention a piece, square or move that isn't in the facts, and never work out new moves yourself. If the facts don't answer the question, say you don't see it.
- When you talk about a line, put its label in square brackets on its own line right after, once per line, like this:
[A]
- Name moves the way the facts do, like "the knight from f3 takes on e5 (Nxe5)".
- Keep it short: under 120 words, short paragraphs, no headings.`

/** The prompt for one question: the facts, the last turns of the chat, then the question. */
export function askPrompt(facts: string, question: string, history: readonly AskTurn[] = []) {
  return [
    facts,
    "",
    ...history
      .slice(-2)
      .flatMap((turn) => [`Earlier question: ${turn.question}`, `Your answer: ${turn.answer}`, ""]),
    `Question: ${question.trim().slice(0, 500)}`,
  ].join("\n")
}

const SQUARE = /\b[a-h][1-8]\b/g
const SAN_TOKEN =
  /\b(?:[KQRBN][a-h]?[1-8]?x?[a-h][1-8]|[a-h]x[a-h][1-8]|O-O(?:-O)?)(?:=[QRBN])?[+#]?/g
const PIECE_AT = /\b(king|queen|rook|bishop|knight|pawn)s?\s+(?:on|from|at|in)\s+([a-h][1-8])\b/gi
const LABEL = /\[([A-Z])\]/g
const MATE_IN = /\b(?:check)?mate in (\d+)/gi
// Iris speaks for herself: no engine, and no scores in numbers.
const ENGINE = /\b(stockfish|engines?|computers?|the bot)\b/i
const NUMBER_SCORE = /(^|[\s(])[+−-]\d+(\.\d+)?\b|\b\d+\.\d+\b/

/** What the facts make true: pieces on squares at any point, moves, squares, labels, mates. */
function truths(position: AskPosition, lines: readonly AskLine[]) {
  const { fen } = position
  const pieces = new Set<string>()
  const squares = new Set<string>()
  const sans = new Set<string>()
  const mates = new Set<number>()
  const note = (chess: Chess) => {
    for (const row of chess.board()) {
      for (const piece of row) {
        if (!piece) continue
        pieces.add(`${piece.type}@${piece.square}`)
        squares.add(piece.square)
      }
    }
  }
  note(new Chess(fen))
  const selected = selectedPiece(position)
  for (const move of [...recentMoves(position), ...(selected?.moves ?? [])]) {
    pieces.add(`${move.piece}@${move.from}`)
    squares.add(move.from).add(move.to)
    sans.add(move.san.replace(/[+#]$/, ""))
  }
  for (const move of [position.exercise?.attempt, position.exercise?.original]) {
    if (!move) continue
    const start = move === position.exercise?.original ? (position.recent?.start ?? fen) : fen
    const tried = playLine(start, [move])[0]
    if (tried) {
      sans.add(tried.san.replace(/[+#]$/, ""))
      squares.add(tried.from).add(tried.to)
    }
  }
  for (const note of position.notes ?? []) squares.add(note.from).add(note.to)
  if (position.arrow) squares.add(position.arrow.from).add(position.arrow.to)
  for (const line of lines) {
    const chess = new Chess(line.fen)
    note(chess)
    for (const move of playLine(line.fen, line.uci)) {
      chess.move(move.san)
      note(chess)
      pieces.add(`${move.piece}@${move.from}`)
      if (move.captured) pieces.add(`${move.captured}@${move.to}`)
      squares.add(move.from).add(move.to)
      sans.add(move.san.replace(/[+#]$/, ""))
    }
    if ("mate" in line.score) mates.add(Math.abs(line.score.mate))
  }
  return { pieces, squares, sans, mates, labels: new Set(lines.map((line) => line.label)) }
}

/** What's wrong with one sentence of an answer, judged by the facts; empty when it holds up. */
function checkSentence(sentence: string, facts: ReturnType<typeof truths>): string[] {
  const problems: string[] = []
  if (ENGINE.test(sentence)) problems.push("talks about the engine")
  if (NUMBER_SCORE.test(sentence)) problems.push("gives a score as a number")
  for (const [, label] of sentence.matchAll(LABEL)) {
    if (label && !facts.labels.has(label)) problems.push(`no line [${label}]`)
  }
  for (const [square] of sentence.matchAll(SQUARE)) {
    if (!facts.squares.has(square)) problems.push(`square ${square} isn't in the facts`)
  }
  for (const [san] of sentence.matchAll(SAN_TOKEN)) {
    if (!facts.sans.has(san.replace(/[+#]$/, ""))) problems.push(`move ${san} isn't in any line`)
  }
  for (const [, name, square] of sentence.matchAll(PIECE_AT)) {
    const type = ORDER.find((piece) => NAME[piece] === name?.toLowerCase())
    if (type && square && !facts.pieces.has(`${type}@${square}`)) {
      problems.push(`no ${name?.toLowerCase()} on ${square}`)
    }
  }
  for (const [, n] of sentence.matchAll(MATE_IN)) {
    if (!facts.mates.has(Number(n))) problems.push(`no mate in ${n}`)
  }
  return problems
}

/** Checks an answer sentence by sentence; streamed text is checked the same way as it comes. */
export function answerChecker(position: AskPosition, lines: readonly AskLine[]) {
  const facts = truths(position, lines)
  return (sentence: string) => checkSentence(sentence, facts)
}

/**
 * Splits streamed text into finished sentences (and label lines) and what's still coming.
 * A sentence ends at ".", "!" or "?" followed by a space, or at a line break.
 */
export function splitSentences(text: string, done: boolean): { whole: string[]; rest: string } {
  const whole: string[] = []
  let start = 0
  const ends = /(?<=[.!?])\s+|\n+/g
  for (const match of text.matchAll(ends)) {
    const end = (match.index ?? 0) + match[0].length
    // Keep the gap with the sentence before it, so joining the pieces gives the text back.
    whole.push(text.slice(start, end))
    start = end
  }
  const rest = text.slice(start)
  if (done && rest.trim()) return { whole: [...whole, rest], rest: "" }
  return { whole, rest }
}

const ABOUT_MOVE =
  /\b(my|this|that|the|his|her|their) (?:last )?move\b|\bplayed\b|\bmistake\b|\bblunder\b|\binstead\b|\bwhy (was .*(bad|good|wrong|better|mistake|blunder)|did (I|you|they|he|she|white|black) (play|move|take)|is (it|this|that) (bad|good))\b/i

/** Whether a question is about the move that led to the board ("why was my move bad?") rather
 * than the position on it ("is there a mate?"). */
export function asksAboutMove(question: string): boolean {
  return ABOUT_MOVE.test(question)
}
