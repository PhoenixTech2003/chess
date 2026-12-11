import type { CoachTag, IrisEvent, Score } from "@chess/game"
import {
  engineSlipped,
  type IrisMood,
  type IrisPhase,
  irisBoard,
  type MoveRating,
  moodForPlayerMove,
  parseUciMove,
  reviewMove,
  standingFor,
  worthComment,
} from "@chess/game"
import type { Color, Move, Square } from "chess.js"
import { useEffect, useRef, useState } from "react"

/** What Iris needs from the app: Stockfish's verdicts and Gemma's lines. */
export type CoachApi = {
  /** Starts the language model if needed and reports whether it answers. */
  status(): Promise<boolean>
  analyse(moves: readonly string[]): Promise<{ bestMove: string | null; score: Score }>
  /** Streams a line: `onText` gets what may be shown so far; resolves with the final line. */
  speak(event: IrisEvent, onText: (text: string) => void): Promise<string>
}

/** Her recorded reactions, where the app can play them. */
export type CoachVoice = { react(mood: IrisMood): void; hush(): void }

/** One thing Iris said, and the move it was about. */
export type CoachRemark = {
  /** Moves played when it was said: the position after the move she spoke about. */
  ply: number
  san: string
  color: Color
  mood: IrisMood
  tag: CoachTag | null
  line: string
}

export type CoachState = {
  /** Counts up with each line she starts, so a screen can tell one line from the next. */
  id: number
  mood: IrisMood
  tag: CoachTag | null
  line: string | null
  /** Waiting for her first word. */
  pending: boolean
  /** Her line is still arriving. */
  streaming: boolean
  arrow: { from: Square; to: Square } | null
  mark: { square: Square; rating: MoveRating } | null
  /** Everything she has said this game, oldest first. Taking a move back drops what followed. */
  history: CoachRemark[]
}

const IDLE: Omit<CoachState, "history"> = {
  id: 0,
  mood: "neutral",
  tag: null,
  line: null,
  pending: false,
  streaming: false,
  arrow: null,
  mark: null,
}

const SLIPPED: CoachTag = { text: "They slipped", tone: "good" }

const TAGS: Record<MoveRating, CoachTag | null> = {
  best: { text: "Great find", tone: "good" },
  good: null,
  pointless: { text: "Pointless", tone: "muted" },
  mistake: { text: "Mistake", tone: "warn" },
  blunder: { text: "Blunder", tone: "bad" },
}

/**
 * Iris follows the game. Stockfish (a separate, full-strength one) rates each move, and the app
 * turns that into her face, the board drawings and, through Gemma, one line of reaction.
 * Stockfish's own moves get a word only when it slips, and never an arrow: Iris doesn't hint.
 */
export function useCoach(input: {
  enabled: boolean
  api: CoachApi
  /** Reacts out loud with a short recorded sound, or null to stay quiet. */
  voice: CoachVoice | null
  moves: readonly Move[]
  player: Color
  over: boolean
}): CoachState {
  const { enabled, api, voice, moves, player, over } = input
  const [state, setState] = useState(IDLE)
  const [history, setHistory] = useState<CoachRemark[]>([])
  // Bumped on take-back and on switching Iris off, so late answers for old moves are dropped.
  const epoch = useRef(0)
  const seen = useRef(0)
  // Each line asked of Gemma gets a number; only the newest one is shown.
  const speech = useRef(0)
  // The player's bad moves in a row.
  const streak = useRef(0)

  useEffect(() => {
    if (enabled) void api.status()
  }, [enabled, api])

  const movesRef = useRef(moves)
  movesRef.current = moves
  const apiRef = useRef(api)
  apiRef.current = api

  // Her voice; a new move, or switching her voice or Iris off, cuts it short.
  const voiceRef = useRef(voice)
  useEffect(() => {
    if (voiceRef.current !== voice || !enabled) voiceRef.current?.hush()
    voiceRef.current = voice
  }, [enabled, voice])
  useEffect(() => () => voiceRef.current?.hush(), [])

  // Switching Iris on or off starts her fresh: she doesn't comment on moves made while she was off.
  useEffect(() => {
    if (!enabled) return
    epoch.current++
    seen.current = movesRef.current.length
    streak.current = 0
    setState(IDLE)
  }, [enabled])

  useEffect(() => {
    if (!enabled) return
    const count = moves.length
    if (count < seen.current) {
      epoch.current++
      seen.current = count
      streak.current = 0
      setHistory((said) => said.filter((remark) => remark.ply <= count))
      setState((current) => ({
        ...current,
        arrow: null,
        mark: null,
        pending: false,
        streaming: false,
      }))
      return
    }
    if (count === seen.current || count === 0 || over) {
      seen.current = count
      return
    }
    seen.current = count

    const move = moves[count - 1]
    if (!move) return
    const mine = move.color === player
    const token = epoch.current
    const lans = moves.map((m) => m.lan)
    const live = () => token === epoch.current

    voiceRef.current?.hush()
    if (mine) {
      setState((current) => ({ ...current, mood: "thinking", arrow: null, mark: null }))
    }

    void (async () => {
      const [before, after] = await Promise.all([
        apiRef.current.analyse(lans.slice(0, count - 1)),
        apiRef.current.analyse(lans),
      ])
      if (!live()) return
      const review = reviewMove({
        move,
        best: before.bestMove,
        before: before.score,
        after: after.score,
      })
      const standing = standingFor(after.score)
      const facts = { standing, phase: phaseOf(moves) }

      let event: IrisEvent | null = null
      if (mine) {
        const mood = moodForPlayerMove(review.rating, move)
        const wrong =
          review.rating === "pointless" ||
          review.rating === "mistake" ||
          review.rating === "blunder"
        const best = wrong && before.bestMove ? parseUciMove(before.bestMove) : null
        const arrow = best ? { from: best.from as Square, to: best.to as Square } : null
        const marked = wrong || mood === "impressed"
        const speaks = worthComment(review.rating, mood)
        streak.current = wrong ? streak.current + 1 : 0
        setState({
          id: speaks ? ++speech.current : speech.current,
          mood,
          tag: speaks ? TAGS[review.rating] : null,
          line: null,
          pending: speaks,
          streaming: false,
          arrow,
          mark: marked ? { square: move.to, rating: review.rating } : null,
        })
        if (speaks) {
          event = {
            mover: "player",
            rating: review.rating,
            ...facts,
            arrow: !!arrow,
            mark: marked,
            streak: streak.current,
            board: irisBoard({
              move,
              best: arrow ? before.bestMove : null,
              reply: after.bestMove,
            }),
          }
        }
      } else if (engineSlipped(review)) {
        const id = ++speech.current
        setState((current) => ({
          ...current,
          id,
          mood: "smug",
          tag: SLIPPED,
          line: null,
          pending: true,
          streaming: false,
        }))
        event = {
          mover: "engine",
          rating: review.rating,
          ...facts,
          arrow: false,
          mark: false,
          streak: 0,
          // Only their move: the best answer to it would be a hint.
          board: irisBoard({ move }),
        }
      }

      if (!event) return
      const face: IrisMood =
        event.mover === "engine" ? "smug" : moodForPlayerMove(review.rating, move)
      // Her reaction plays the moment the move is rated, while Gemma writes her line.
      voiceRef.current?.react(face)
      const asked = speech.current
      const tag = event.mover === "engine" ? SLIPPED : TAGS[review.rating]
      const latest = () => live() && asked === speech.current
      const line = await apiRef.current.speak(event, (text) => {
        if (latest())
          setState((current) => ({ ...current, line: text, pending: false, streaming: true }))
      })
      if (!latest()) return
      setState((current) => ({ ...current, line, pending: false, streaming: false }))
      if (line.trim())
        setHistory((said) => [
          ...said,
          { ply: count, san: move.san, color: move.color, mood: face, tag, line },
        ])
    })().catch(() => {
      if (live()) setState((current) => ({ ...current, pending: false, streaming: false }))
    })
  }, [enabled, moves, player, over])

  return enabled ? { ...state, history } : { ...IDLE, mood: "asleep", history }
}

/** Early on is the opening; once most pieces (not pawns) are gone it's the endgame. */
function phaseOf(moves: readonly Move[]): IrisPhase {
  if (moves.length < 20) return "opening"
  const taken = moves.filter((move) => move.captured && move.captured !== "p").length
  return taken >= 8 ? "endgame" : "middlegame"
}
