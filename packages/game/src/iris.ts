import { Chess, type Move } from "chess.js"
import type { MoveRating, Standing } from "./review"
import { parseUciMove } from "./uci"

/**
 * Iris's script. The language model only ever sees IRIS_SYSTEM and a prompt built by
 * irisPrompt from fixed values, and every reply goes through cleanIrisLine before anyone sees
 * it. Anything that fails falls back to a written line, so Iris never shows raw model output.
 *
 * She has two profiles. "simple" is Gemma on this computer: it can't read a position, so it only
 * hears the rating and the standing and may not name a piece. "sharp" is a bigger hosted model
 * (DeepSeek): it also gets the real moves (IrisBoard), says more and may talk about the pieces,
 * but still never writes notation.
 */

export type IrisProfile = "simple" | "sharp"

export type IrisEvent = {
  mover: "player" | "engine"
  rating: MoveRating
  standing: Standing
  arrow: boolean
  mark: boolean
  phase: IrisPhase
  /** The player's bad moves in a row, this one included (0 when this move was fine). */
  streak: number
  /** The real moves, for the sharp profile only. */
  board?: IrisBoard
}

/** Moves in SAN, made by chess.js from the game, never from anything the person types. */
export type IrisBoard = {
  /** The position before the move. */
  fen: string
  played: string
  /** Stockfish's better move: only when the gold arrow shows it, so she never gives it away. */
  best: string | null
  /** The opponent's best answer to the player's move (what it threatens); null for theirs. */
  reply: string | null
}

const sanOf = (fen: string, uci: string | null | undefined): string | null => {
  if (!uci) return null
  try {
    return new Chess(fen).move(parseUciMove(uci)).san
  } catch {
    return null
  }
}

/** The board facts for a move, from Stockfish's UCI moves. */
export function irisBoard(input: {
  move: Pick<Move, "before" | "after" | "san">
  best?: string | null
  reply?: string | null
}): IrisBoard {
  const { move } = input
  return {
    fen: move.before,
    played: move.san,
    best: sanOf(move.before, input.best),
    reply: sanOf(move.after, input.reply),
  }
}

const FEN = /^[pnbrqkPNBRQK1-8/]{15,71} [wb] (-|[KQkq]{1,4}) (-|[a-h][36]) \d{1,3} \d{1,4}$/
const SAN = /^([KQRBN][a-h]?[1-8]?x?[a-h][1-8]|([a-h]x)?[a-h][1-8](=[QRBN])?|O-O(-O)?)[+#]?$/
const sanOrNull = (value: unknown) =>
  value === null || (typeof value === "string" && SAN.test(value))

function isBoard(value: unknown): value is IrisBoard {
  if (typeof value !== "object" || value === null) return false
  const v = value as Record<string, unknown>
  return (
    typeof v.fen === "string" &&
    FEN.test(v.fen) &&
    typeof v.played === "string" &&
    SAN.test(v.played) &&
    sanOrNull(v.best) &&
    sanOrNull(v.reply)
  )
}

export type IrisPhase = "opening" | "middlegame" | "endgame"

const PHASES = new Set(["opening", "middlegame", "endgame"])

const MOVERS = new Set(["player", "engine"])
const RATINGS = new Set(["best", "good", "pointless", "mistake", "blunder"])
const STANDINGS = new Set(["winning", "better", "equal", "worse", "losing"])

/** Narrows anything that crossed the IPC boundary to a valid event, or null. */
export function parseIrisEvent(value: unknown): IrisEvent | null {
  if (typeof value !== "object" || value === null) return null
  const v = value as Record<string, unknown>
  if (typeof v.mover !== "string" || !MOVERS.has(v.mover)) return null
  if (typeof v.rating !== "string" || !RATINGS.has(v.rating)) return null
  if (typeof v.standing !== "string" || !STANDINGS.has(v.standing)) return null
  if (typeof v.arrow !== "boolean" || typeof v.mark !== "boolean") return null
  if (typeof v.phase !== "string" || !PHASES.has(v.phase)) return null
  if (
    typeof v.streak !== "number" ||
    !Number.isInteger(v.streak) ||
    v.streak < 0 ||
    v.streak > 20
  ) {
    return null
  }
  if (v.board !== undefined && !isBoard(v.board)) return null
  return v as IrisEvent
}

export const IRIS_SYSTEM = `You're Iris. You're sitting next to your friend while they play a game of chess, and you react out loud to what just happened, the way a real person would.

How you talk:
- Casual and natural, like talking to a friend on the couch. Contractions, everyday words.
- Usually one short sentence, under 15 words. Never more than two.
- Honest and a little teasing, but warm. You're on their side.
- A real reaction, not a performance. No commentator voice, no fancy words, no metaphors, no pet names.
- Never insult them or call a move dumb or stupid. Don't say "dude".
- Say something specific to this moment. Never fall back on "that was rough" or "that was a big one".
- Call the other side "your opponent" or "they". Never name it or call it a computer or engine.

You can't see the pieces, so you never:
- name a piece (king, queen, rook, bishop, knight, pawn) or say what a move took, lost or attacked
- name a square or write chess notation
- explain a move or give advice about what to play next

The only suggestion you ever make is pointing at the gold arrow, when there is one: "Mmm, maybe you should've played like this." Never say what the arrow's move does.
`

/**
 * The sharp profile's model. "deepseek-chat" was retired on 2026-07-24; "deepseek-flash" thinks
 * by default, which would delay her line by seconds, so every request turns thinking off.
 */
export const IRIS_DEEPSEEK = {
  baseURL: "https://api.deepseek.com",
  model: "deepseek-flash",
  thinking: { type: "disabled" },
  temperature: 1.1,
  maxTokens: 120,
} as const

export const IRIS_SHARP_SYSTEM = `You're Iris. You're sitting next to your friend while they play a game of chess, and you react out loud to what just happened, like a real person who's genuinely good at chess.

How you talk:
- Casual and natural, like talking to a friend on the couch. Contractions, everyday words.
- One to three short sentences, under 45 words in all.
- Honest and a little teasing, but warm. You're on their side.
- Be specific about this move: what it wins, drops, threatens or misses, in plain words. You can name pieces ("your knight", "their queen") and ideas like a fork, a pin or a loose piece.
- Never write chess notation or name a square: say "your knight", never "Nf3" or "the knight on f3".
- Never insult them or call a move dumb or stupid. Don't say "dude". No commentator voice, no metaphors, no pet names, no emoji, no lists.
- Call the other side "your opponent" or "they". Never name it or call it a computer or engine.
- Only mention a better move when you're told one: it's the gold arrow on the board. Never tell them what to play next.
- Trust the facts you're given over your own reading of the position. If you're not sure what a move does, react to how good it was and how the game stands instead of guessing.
`

const RATING_TEXT: Record<MoveRating, string> = {
  best: "a really good move, the best one there was",
  good: "a fine move",
  pointless: "a pointless move: it doesn't do anything and costs a little",
  mistake: "a mistake",
  blunder: "a blunder, a really bad move",
}

const STANDING_TEXT: Record<Standing, string> = {
  winning: "your friend is clearly winning",
  better: "your friend is a bit ahead",
  equal: "it's about even",
  worse: "your friend is a bit behind",
  losing: "your friend is clearly losing",
}

const PHASE_TEXT: Record<IrisPhase, string> = {
  opening: "It's still the opening.",
  middlegame: "It's the middle of the game.",
  endgame: "It's the endgame, not many pieces left.",
}

const MARK_TEXT: Partial<Record<MoveRating, string>> = {
  best: 'a green "!" on their move',
  pointless: 'a grey "?!" on their move',
  mistake: 'an amber "?" on their move',
  blunder: 'a red "??" on their move',
}

/**
 * Ways to start her line, each built from a fact about this move; Gemma finishes the sentence.
 * litert-lm always returns the model's single most likely reply (it ignores temperature) and the
 * small model ignores style hints, so the start of the line is what keeps her from repeating.
 */
export function irisStarts(event: IrisEvent): string[] {
  const starts: string[] = []
  const ahead = event.standing === "winning" || event.standing === "better"
  if (event.mover === "engine") {
    starts.push(
      "Ha, your opponent just",
      "Wait, did they just",
      "Ooh, your opponent actually",
      "Okay, now you",
    )
    if (event.phase === "endgame") starts.push("In the endgame? That's")
    return starts
  }
  if (event.rating === "best") {
    starts.push("Okay, I see you", "Wait, you actually", "Huh. Didn't think you'd", "Look at you,")
    if (ahead) starts.push("Now you're")
    return starts
  }
  if (event.rating === "pointless") {
    starts.push("Hm. What was", "Okay, so you just", "Um, why", "So that move")
    if (event.phase === "opening") starts.push("It's only the opening and")
  } else {
    starts.push("Ugh, you", "Wait, why would you", "No no no, you", "Ouch, you just")
    if (event.rating === "blunder") starts.push("Well, that might be")
  }
  if (event.streak >= 2) starts.push("Again? You", "Another one? Okay,")
  if (event.arrow) {
    starts.push(
      "Mmm, maybe you should've played",
      "See the gold arrow? That's",
      "Psst, the gold arrow",
    )
  }
  if (ahead) starts.push("You're still ahead, but")
  if (event.standing === "losing") starts.push("Okay, this game is")
  return starts
}

export function irisPrompt(event: IrisEvent, start?: string): string {
  const drawn: string[] = []
  const mark = MARK_TEXT[event.rating]
  if (event.mark && mark) drawn.push(mark)
  if (event.arrow) drawn.push("a gold arrow showing a better move")
  const what =
    event.mover === "player"
      ? `Your friend just played ${RATING_TEXT[event.rating]}.`
      : `Their opponent just played ${RATING_TEXT[event.rating]}, so your friend has a chance now.`
  return [
    what,
    ...(event.streak >= 2 ? [`That's ${event.streak} bad moves in a row from them.`] : []),
    PHASE_TEXT[event.phase],
    `Now ${STANDING_TEXT[event.standing]}.`,
    `On the board: ${drawn.length ? drawn.join(", and ") : "nothing new"}.`,
    ...(start ? [`Start with "${start}" and finish the thought in your own words.`] : []),
    "What do you say?",
  ].join("\n")
}

/** The sharp profile's prompt: the simple one plus the real moves and what she said lately. */
export function irisSharpPrompt(event: IrisEvent, recent: readonly string[] = []): string {
  const board = event.board
  const whose = event.mover === "player" ? "your friend's" : "their opponent's"
  return [
    ...(board
      ? [
          `The position before the move (FEN): ${board.fen}`,
          `The move, ${whose}: ${board.played}`,
          ...(board.best ? [`The better move, shown by the gold arrow: ${board.best}`] : []),
          ...(board.reply ? [`Their opponent's best answer now: ${board.reply}`] : []),
          "Put any of this in plain words, never in notation.",
        ]
      : []),
    ...(recent.length
      ? [`You said these lately, so say something new: ${recent.map((l) => `"${l}"`).join(" ")}`]
      : []),
    irisPrompt(event),
  ].join("\n")
}

// Squares and coordinates (e4, h8), piece moves (Nf3, Bxf7), castling and move numbers.
const NOTATION = /\b[a-h][1-8]\b|\b[KQRBN]x?[a-h]?[1-8]?x?[a-h][1-8]|\bO-O\b|\b0-0\b|\b\d+\.\s*\S/i
// Advice about what to play: never allowed.
const ADVICE =
  /\b(try|consider|i suggest|recommend|next time|go for|play the|move your|push|look for|aim for|focus on|make sure|don't forget|remember to|watch out for)\b/i
// "You should've…": allowed only when there's a gold arrow for it to point at.
const SHOULD =
  /\b(you should|should have|should've|you could|could have|could've|why not|i'd|i would|instead of|better to)\b/i
// She can't see the pieces, so she never names them or what happened to them.
const PIECES =
  /\b(king|queen|rook|bishop|knight|pawn|pieces?|horse|castle[ds]?|castling|material|exchange|fork|pin(ned)?|skewer|hanging|dropped|captured?|took|takes)\b/i
const BANNED = /[#@`<>[\]{}|\\]|https?:|\n\s*([-•+]|\d+[.)])\s|~~/

// Her lines are rendered as Markdown, but only emphasis gets through: links, headings, lists,
// code and HTML are refused here and not rendered by the panel either.
const tidy = (raw: string) =>
  raw
    .trim()
    .replace(/^["'“”‘’]+|["'“”‘’]+$/g, "")
    .replace(/\p{Extended_Pictographic}/gu, "")
    .replace(/\s+/g, " ")
    .trim()

// She teases, she doesn't insult.
const HARSH =
  /\b(dumb|stupid|idiot|idiotic|moron|pathetic|dude)\b|(that was|that's) (rough|a big one)/i

// The other side is "your opponent", whoever it is: a human in a review, Stockfish in a game.
const NAMES_OPPONENT = /\b(stockfish|the (computer|engine|bot|ai))\b/i

// The sharp profile may talk about the pieces and say a little more.
const LIMITS: Record<IrisProfile, { sentences: number; chars: number }> = {
  simple: { sentences: 2, chars: 170 },
  sharp: { sentences: 3, chars: 280 },
}

const breaksRules = (text: string, arrow: boolean, profile: IrisProfile) =>
  NAMES_OPPONENT.test(text) ||
  NOTATION.test(text) ||
  HARSH.test(text) ||
  (!arrow && SHOULD.test(text)) ||
  (profile === "simple" && (PIECES.test(text) || ADVICE.test(text)))

const firstSentences = (text: string, count: number) =>
  (text.match(/[^.!?]+[.!?]+/g) ?? [text])
    .slice(0, count)
    .map((sentence) => sentence.trim())
    .join(" ")

/**
 * Returns a safe line for the bubble, or null when the reply breaks a rule. `arrow`: a gold arrow
 * is on the board, so "you should've played like this" may point at it.
 */
export function cleanIrisLine(
  raw: string,
  arrow = false,
  profile: IrisProfile = "simple",
): string | null {
  if (BANNED.test(raw)) return null
  const text = tidy(raw)
  if (!text || breaksRules(text, arrow, profile)) return null
  const limit = LIMITS[profile]
  const line = firstSentences(text, limit.sentences)
  if (line.length < 4 || line.length > limit.chars) return null
  return line
}

export type IrisDraft = {
  /** What may be on screen now: whole words only, each already checked. */
  shown: string
  /** False once the reply has broken a rule: stop and use a written line instead. */
  ok: boolean
  /** She has said enough (her profile's sentences): end the stream. */
  done: boolean
}

/**
 * Checks a reply while it streams. A word only appears once the next one has started, so a
 * square name or a piece of advice is caught before any of it is shown.
 */
export function irisDraft(raw: string, arrow = false, profile: IrisProfile = "simple"): IrisDraft {
  const limit = LIMITS[profile]
  const cut = raw.search(/\s\S*$/)
  const whole = cut === -1 ? "" : raw.slice(0, cut)
  if (BANNED.test(raw)) return { shown: "", ok: false, done: true }
  const text = tidy(whole)
  if (!text) return { shown: "", ok: true, done: false }
  if (breaksRules(text, arrow, profile) || text.length > limit.chars) {
    return { shown: "", ok: false, done: true }
  }
  const sentences = text.match(/[^.!?]+[.!?]+/g) ?? []
  return sentences.length >= limit.sentences
    ? { shown: firstSentences(text, limit.sentences), ok: true, done: true }
    : { shown: text, ok: true, done: false }
}

const FALLBACK: Record<string, readonly string[]> = {
  "player:best": [
    "Okay, that was actually good.",
    "Wait, you saw that? Nice.",
    "Huh. Didn’t expect that from you.",
  ],
  "player:pointless": [
    "Hm. What was that for?",
    "So that just… happened. Okay.",
    "That one didn’t really do anything.",
  ],
  "player:mistake": [
    "Ugh, you just gave some of that back.",
    "Mmm, maybe you should’ve played like this.",
    "Ouch. That one’s going to cost you.",
  ],
  "player:blunder": [
    "No no no. Maybe like the gold arrow?",
    "Oh, you did not just do that.",
    "Okay, I can’t watch.",
  ],
  engine: [
    "Wait, did they just mess up?",
    "Ha, your opponent slipped. Your turn.",
    "Ooh. Looks like they’re having an off day.",
  ],
}

export function fallbackIrisLine(event: IrisEvent, pick = Math.random()): string {
  const key = event.mover === "engine" ? "engine" : `player:${event.rating}`
  const lines = FALLBACK[key] ?? FALLBACK["player:mistake"] ?? []
  return lines[Math.floor(pick * lines.length) % lines.length] ?? "Hmm."
}

/** A short label beside Iris's line, like "Blunder", coloured by tone. */
export type CoachTag = {
  text: string
  tone: "good" | "muted" | "warn" | "bad"
}
