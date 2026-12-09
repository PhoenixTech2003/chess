import {
  type CoachTag,
  type Frame,
  type GameReview,
  type IrisEvent,
  type IrisMood,
  irisBoard,
  reviewLine,
  standingFor,
} from "@chess/game"
import type { Color } from "chess.js"
import { useEffect, useRef, useState } from "react"
import { reviewMomentLine } from "@/data/coach"

const BAD = new Set(["pointless", "mistake", "blunder"])

/**
 * Iris on a reviewed move: her written line at once, then DeepSeek's (when there's a key) for
 * the moments that matter, your slips and theirs. Each line is asked for once per game.
 */
export function useReviewIris(
  review: GameReview | null,
  frames: readonly Frame[],
  ply: number,
  player: Color,
  nextKey: string,
): { mood: IrisMood; tag: CoachTag | null; line: string } | null {
  const lines = useRef(new Map<number, string>())
  const [, refresh] = useState(0)
  const written = review ? reviewLine(review, ply, player, nextKey) : null
  const event = review ? momentEvent(review, frames, ply, player) : null

  // biome-ignore lint/correctness/useExhaustiveDependencies: one request per reviewed move
  useEffect(() => {
    if (!event || lines.current.has(ply)) return
    let live = true
    void reviewMomentLine(event).then((line) => {
      if (!line) return
      lines.current.set(ply, line)
      if (live) refresh((n) => n + 1)
    })
    return () => {
      live = false
    }
  }, [review, ply])

  if (!written) return null
  return { ...written, line: lines.current.get(ply) ?? written.line }
}

/** What Iris is told about a reviewed move, or null when it's not worth a word. */
function momentEvent(
  review: GameReview,
  frames: readonly Frame[],
  ply: number,
  player: Color,
): IrisEvent | null {
  const reviewed = review.moves[ply - 1]
  const move = frames[ply]?.move
  if (!reviewed || !move) return null
  const mine = reviewed.color === player
  const slipped = !mine && (reviewed.rating === "mistake" || reviewed.rating === "blunder")
  if (mine ? !BAD.has(reviewed.rating) : !slipped) return null

  const sign = player === "w" ? 1 : -1
  const playerCp = sign * (review.evals[ply] ?? 0)
  let streak = 0
  for (let i = ply - 1; mine && i >= 0; i -= 2) {
    if (!BAD.has(review.moves[i]?.rating ?? "")) break
    streak++
  }
  const played = frames.slice(1, ply + 1).flatMap((frame) => (frame.move ? [frame.move] : []))
  const taken = played.filter((m) => m.captured && m.captured !== "p").length
  return {
    mover: mine ? "player" : "engine",
    rating: reviewed.rating,
    standing: standingFor({ cp: -playerCp }),
    // The phone's review shows the better move in gold, so she may point at it.
    arrow: mine,
    mark: mine,
    phase: ply < 20 ? "opening" : taken >= 8 ? "endgame" : "middlegame",
    streak: mine ? streak : 0,
    board: irisBoard({
      move,
      best: mine ? reviewed.best : null,
      reply: mine ? review.moves[ply]?.best : null,
    }),
  }
}
