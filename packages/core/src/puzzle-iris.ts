import type { CoachTag, Explanation, IrisMood } from "@chess/game"
import type { PuzzleStatus } from "./usePuzzle"

export type PuzzleIris = { mood: IrisMood; tag: CoachTag | null; line: string }
export type PuzzleContext = "lichess" | "mine" | "review"

const pick = (lines: readonly string[], seed: number) => lines[seed % lines.length] ?? ""

const START: Record<PuzzleContext, readonly string[]> = {
  lichess: [
    "Okay, there’s something good in here. Your move.",
    "Look closely. Something here *wins*.",
    "Mm, I like this one. Go on.",
  ],
  mine: [
    "Remember this one? You missed it. Have another go.",
    "This is from your game. There was something better here.",
  ],
  review: [
    "Okay, again. What should you have played here?",
    "Take your time. There’s a better move here.",
  ],
}

/** What Iris says and how she looks while a puzzle (or a retry in a review) is played. */
export function puzzleIris(
  status: PuzzleStatus,
  context: PuzzleContext,
  hint: number,
  seed: number,
  explained: Omit<Explanation, "why"> | null = null,
): PuzzleIris {
  const answer = explained?.answer ?? ""
  switch (status) {
    case "setting-up":
      return { mood: "thinking", tag: null, line: "Watch this move first." }
    case "solving":
      if (hint === 1)
        return { mood: "smug", tag: null, line: explained?.idea ?? "Look around carefully." }
      if (hint === 2) {
        return {
          mood: "smug",
          tag: null,
          line: explained?.piece ?? "Psst. Look at the piece I lit up.",
        }
      }
      if (hint >= 3) return { mood: "smug", tag: null, line: answer || "Follow the gold arrow." }
      return { mood: "neutral", tag: null, line: pick(START[context], seed) }
    case "wrong":
      return {
        mood: "disappointed",
        tag: { text: "Not quite", tone: "warn" },
        line: pick(
          ["Nope, not that one. Try again.", "Mm, no. Look again.", "Close, but no."],
          seed,
        ),
      }
    case "showing":
      return { mood: "unimpressed", tag: null, line: answer || "Fine, here’s how it goes. Watch." }
    case "solved":
      return {
        mood: "impressed",
        tag: { text: "Solved", tone: "good" },
        line: `${pick(["There it is!", "*Yes.* That’s the one.", "Ooh, look at you."], seed)} ${answer}`.trim(),
      }
    case "finished":
      return {
        mood: "neutral",
        tag: { text: "Done", tone: "muted" },
        line:
          answer || pick(["Got there in the end.", "Okay, now you know it for next time."], seed),
      }
  }
}

/** The hint button names what it will show next. */
export const hintLabel = (hint: number) =>
  hint === 0 ? "Hint" : hint === 1 ? "Which piece?" : "Show the move"
