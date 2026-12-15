import {
  applyTrackedMove,
  askBoard,
  explainBest,
  type Puzzle,
  type PuzzleStatus,
  parseUciMove,
  type Score,
  type TrackedPiece,
  trackPieces,
} from "@chess/game"
import { Chess, type Color, type Move, type Square } from "chess.js"
import { useCallback, useEffect, useRef, useState } from "react"

export type { PuzzleStatus }

type Board = {
  pieces: TrackedPiece[]
  lastMove: readonly [Square, Square] | null
  check: Square | null
  droppedId: string | null
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

function boardOf(
  chess: Chess,
  pieces: TrackedPiece[],
  move: Move | null,
  droppedId: string | null,
): Board {
  const check = chess.inCheck()
    ? (pieces.find((piece) => piece.type === "k" && piece.color === chess.turn())?.square ?? null)
    : null
  return { pieces, lastMove: move ? [move.from, move.to] : null, check, droppedId }
}

/**
 * Plays a puzzle: the opponent's setting-up move first, then the solver's moves are checked
 * against the solution (any mate counts too) and the replies play themselves.
 */
export function usePuzzle(
  puzzle: Puzzle | null,
  events: {
    onMove: (move: Move) => void
    onWrong: () => void
    onDone: (clean: boolean) => void
  },
) {
  const chess = useRef(new Chess()).current
  const [board, setBoard] = useState<Board>({
    pieces: [],
    lastMove: null,
    check: null,
    droppedId: null,
  })
  const [status, setStatus] = useState<PuzzleStatus>("setting-up")
  const [solver, setSolver] = useState<Color>("w")
  const [selected, setSelected] = useState<Square | null>(null)
  const [hint, setHint] = useState(0)
  const [attempted, setAttempted] = useState<string>()
  const [wrongSquare, setWrongSquare] = useState<Square | null>(null)
  // A move number to look back at, or null for the position being played.
  const [view, setView] = useState<{ at: number; board: Board } | null>(null)
  const step = useRef(0)
  // The latest explanation, kept so Iris can still say it once the puzzle is over.
  const explained = useRef<ReturnType<typeof explainNow>>(null)
  const clean = useRef(true)
  // Bumped for each new puzzle, so timers from the last one do nothing.
  const run = useRef(0)
  const latest = useRef(events)
  latest.current = events

  const play = useCallback(
    (uci: string, dropped = false): Move | null => {
      const parsed = parseUciMove(uci)
      let move: Move
      try {
        move = chess.move({ from: parsed.from, to: parsed.to, promotion: parsed.promotion ?? "q" })
      } catch {
        return null
      }
      setView(null)
      setBoard((current) => {
        const pieces = applyTrackedMove(current.pieces, move)
        const id = dropped ? (pieces.find((piece) => piece.square === move.to)?.id ?? null) : null
        return boardOf(chess, pieces, move, id)
      })
      latest.current.onMove(move)
      return move
    },
    [chess],
  )

  useEffect(() => {
    const token = ++run.current
    if (!puzzle) return
    chess.load(puzzle.startFen)
    step.current = 0
    explained.current = null
    clean.current = true
    setHint(0)
    setSelected(null)
    setWrongSquare(null)
    setAttempted(undefined)
    setView(null)
    setStatus("setting-up")
    setBoard(boardOf(chess, trackPieces(chess), null, null))
    const { lastMove } = puzzle
    if (!lastMove) {
      setSolver(chess.turn())
      setStatus("solving")
      return
    }
    setSolver(chess.turn() === "w" ? "b" : "w")
    void sleep(700).then(() => {
      if (token !== run.current) return
      play(lastMove)
      setStatus("solving")
    })
  }, [puzzle, chess, play])

  const finish = useCallback(() => {
    setStatus(clean.current ? "solved" : "finished")
    latest.current.onDone(clean.current)
  }, [])

  function attempt(from: Square, to: Square, dropped: boolean): boolean {
    if (!puzzle || status !== "solving") return false
    const legal = chess.moves({ square: from, verbose: true }).filter((move) => move.to === to)
    if (!legal.length) return false
    const expected = puzzle.solution[step.current] ?? ""
    const promotion =
      expected.slice(0, 4) === `${from}${to}` ? expected.slice(4) : (legal[0]?.promotion ?? "")
    const uci = `${from}${to}${promotion}`
    setSelected(null)
    setHint(0)
    const snapshot = board
    const move = play(uci, dropped)
    if (!move) return false

    if (uci === expected || chess.isCheckmate()) {
      setAttempted(undefined)
      step.current++
      if (step.current >= puzzle.solution.length || chess.isCheckmate()) {
        finish()
        return true
      }
      const token = run.current
      const reply = puzzle.solution[step.current] ?? ""
      void sleep(450).then(() => {
        if (token !== run.current) return
        play(reply)
        step.current++
      })
      return true
    }

    // A wrong move shows for a moment, then goes back.
    clean.current = false
    setStatus("wrong")
    setWrongSquare(move.to)
    setAttempted(uci)
    latest.current.onWrong()
    const token = run.current
    void sleep(900).then(() => {
      if (token !== run.current) return
      chess.undo()
      setBoard(snapshot)
      setWrongSquare(null)
      setStatus("solving")
    })
    return true
  }

  async function showSolution() {
    if (!puzzle || status !== "solving") return
    clean.current = false
    setStatus("showing")
    setAttempted(undefined)
    setSelected(null)
    const token = run.current
    while (step.current < puzzle.solution.length) {
      await sleep(650)
      if (token !== run.current) return
      play(puzzle.solution[step.current] ?? "")
      step.current++
    }
    finish()
  }

  function currentExplanation() {
    if (puzzle && status === "solving") {
      explained.current = explainNow(puzzle, chess.fen(), step.current) ?? explained.current
    }
    return explained.current
  }

  const expected = chess.turn() === solver ? puzzle?.solution[step.current] : undefined
  const hinted = expected ? parseUciMove(expected) : null

  // Looking back replays the moves so far from the start, so pieces keep their identities.
  const history = puzzle ? chess.history({ verbose: true }) : []
  const total = history.length
  const shown = view?.board ?? board
  const at = view?.at ?? total
  const looking = view !== null
  const canStep = status !== "setting-up" && total > 0
  const go = (to: number) => {
    if (!canStep || !puzzle) return
    const next = Math.max(0, Math.min(total, to))
    setSelected(null)
    setView(
      next >= total ? null : { at: next, board: frameAt(puzzle.startFen, history.slice(0, next)) },
    )
  }

  return {
    ...shown,
    position: askBoard(puzzle?.startFen ?? chess.fen(), history, at),
    exercise: {
      status,
      hint: looking ? 0 : hint,
      themes: puzzle?.themes,
      attempt: !looking && status === "solving" ? attempted : undefined,
      expected: !looking && status === "solving" ? expected : undefined,
    },
    /** Where the board is in the moves played: `at` of `total`, and whether that's live. */
    moves: { at, total, looking, go },
    back: () => go(at - 1),
    forward: () => go(at + 1),
    toLive: () => setView(null),
    status,
    solver,
    // Hints go from the idea in words, to the piece lit up, to the arrow.
    selected: looking ? null : (selected ?? (hint >= 2 && hinted ? (hinted.from as Square) : null)),
    targets:
      selected && !looking
        ? chess.moves({ square: selected, verbose: true }).map((move) => move.to)
        : [],
    arrow:
      hint >= 3 && hinted && !looking
        ? { from: hinted.from as Square, to: hinted.to as Square }
        : null,
    explanation: currentExplanation(),
    wrongSquare,
    hint,
    canPlay: status === "solving" && !looking,
    giveHint: () => setHint((level) => Math.min(3, level + 1)),
    showSolution,
    pressSquare(square: Square) {
      // Touching the board while looking back returns to the live position first.
      if (looking) return setView(null)
      if (status !== "solving") return
      if (selected && selected !== square && attempt(selected, square, false)) return
      const piece = chess.get(square)
      setSelected(piece?.color === solver && selected !== square ? square : null)
    },
    dropPiece: (from: Square, to: Square) => {
      attempt(from, to, true)
    },
  }
}

/** The explanation of the move to find now, from Stockfish's line when the puzzle carries one,
 * otherwise from the rest of the solution. */
function explainNow(puzzle: Puzzle, fen: string, step: number) {
  if (step === 0 && puzzle.line) return explainBest(fen, puzzle.line)
  const mate = puzzle.themes.find((theme) => /^mateIn\d$/.test(theme))
  const left = Math.ceil((puzzle.solution.length - step) / 2)
  const score: Score = mate ? { mate: left } : { cp: 0 }
  return explainBest(fen, { score, pv: puzzle.solution.slice(step) })
}

function frameAt(startFen: string, moves: Move[]): Board {
  const replay = new Chess(startFen)
  let pieces = trackPieces(replay)
  for (const move of moves) {
    pieces = applyTrackedMove(pieces, move)
    replay.move(move.lan)
  }
  return boardOf(replay, pieces, moves.at(-1) ?? null, null)
}
