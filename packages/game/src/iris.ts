import type { MoveRating, Standing } from "./review"

/**
 * Iris's script. The language model only ever sees IRIS_SYSTEM and a prompt built by
 * irisPrompt from fixed values, and every reply goes through cleanIrisLine before anyone sees
 * it. Anything that fails falls back to a written line, so Iris never shows raw model output.
 */

export type IrisEvent = {
  mover: "player" | "engine"
  rating: MoveRating
  standing: Standing
  arrow: boolean
  mark: boolean
  phase: IrisPhase
  /** The player's bad moves in a row, this one included (0 when this move was fine). */
  streak: number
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
  return v as IrisEvent
}

export const IRIS_SYSTEM = `You're Iris. You're sitting next to your friend while they play chess against Stockfish, and you react out loud to what just happened, the way a real person would.

How you talk:
- Casual and natural, like talking to a friend on the couch. Contractions, everyday words.
- Usually one short sentence, under 15 words. Never more than two.
- Honest and a little teasing, but warm. You're on their side.
- A real reaction, not a performance. No commentator voice, no fancy words, no metaphors, no pet names.
- Never insult them or call a move dumb or stupid. Don't say "dude".
- Say something specific to this moment. Never fall back on "that was rough" or "that was a big one".

You can't see the pieces, so you never:
- name a piece (king, queen, rook, bishop, knight, pawn) or say what a move took, lost or attacked
- name a square or write chess notation
- explain a move or give advice about what to play next

The only suggestion you ever make is pointing at the gold arrow, when there is one: "Mmm, maybe you should've played like this." Never say what the arrow's move does.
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
      "Ha, Stockfish just",
      "Wait, did Stockfish just",
      "Ooh, Stockfish actually",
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
  if (event.arrow) drawn.push("a gold arrow showing what Stockfish would have played")
  const what =
    event.mover === "player"
      ? `Your friend just played ${RATING_TEXT[event.rating]}.`
      : `Stockfish just played ${RATING_TEXT[event.rating]}, so your friend has a chance now.`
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

const breaksRules = (text: string, arrow: boolean) =>
  NOTATION.test(text) ||
  PIECES.test(text) ||
  ADVICE.test(text) ||
  HARSH.test(text) ||
  (!arrow && SHOULD.test(text))

const firstSentences = (text: string, count: number) =>
  (text.match(/[^.!?]+[.!?]+/g) ?? [text])
    .slice(0, count)
    .map((sentence) => sentence.trim())
    .join(" ")

/**
 * Returns a safe line for the bubble, or null when the reply breaks a rule. `arrow`: a gold arrow
 * is on the board, so "you should've played like this" may point at it.
 */
export function cleanIrisLine(raw: string, arrow = false): string | null {
  if (BANNED.test(raw)) return null
  const text = tidy(raw)
  if (!text || breaksRules(text, arrow)) return null
  const line = firstSentences(text, 2)
  if (line.length < 4 || line.length > 170) return null
  return line
}

export type IrisDraft = {
  /** What may be on screen now: whole words only, each already checked. */
  shown: string
  /** False once the reply has broken a rule: stop and use a written line instead. */
  ok: boolean
  /** She has said enough (two sentences): end the stream. */
  done: boolean
}

/**
 * Checks a reply while it streams. A word only appears once the next one has started, so a
 * square name or a piece of advice is caught before any of it is shown.
 */
export function irisDraft(raw: string, arrow = false): IrisDraft {
  const cut = raw.search(/\s\S*$/)
  const whole = cut === -1 ? "" : raw.slice(0, cut)
  if (BANNED.test(raw)) return { shown: "", ok: false, done: true }
  const text = tidy(whole)
  if (!text) return { shown: "", ok: true, done: false }
  if (breaksRules(text, arrow) || text.length > 170) return { shown: "", ok: false, done: true }
  const sentences = text.match(/[^.!?]+[.!?]+/g) ?? []
  return sentences.length >= 2
    ? { shown: firstSentences(text, 2), ok: true, done: true }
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
    "Wait, did Stockfish just mess up?",
    "Ha, Stockfish slipped. Your turn.",
    "Ooh. Even Stockfish has off days.",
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
