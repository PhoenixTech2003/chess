import type { TimeControlId } from "@chess/game"
import {
  applyTrackedMove,
  boardOutcome,
  isFullStrength,
  type Outcome,
  parseTimeControl,
  parseUciMove,
  strengthLabel,
  type TrackedPiece,
  trackPieces,
} from "@chess/game"
import { Chess, type Color, type Move, type PieceSymbol, type Square } from "chess.js"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"

export type Side = "white" | "random" | "black"
export type GameSetup = { elo: number; side: Side; time: TimeControlId; game: number }

/** How quickly Stockfish answers: with a human-like pause, or at once. */
export type Pace = "natural" | "instant"

/** The engine the game plays against: a process on desktop, a WebView on phones. */
export type GameEngine = {
  newGame(elo: number | null): Promise<void>
  bestMove(request: { moves: readonly string[]; movetimeMs?: number }): Promise<string>
  stop(): Promise<void> | void
}

type Position = {
  pieces: TrackedPiece[]
  moves: Move[]
  outcome: Outcome | null
  droppedId: string | null
}

type Clocks = { w: number; b: number; since: number }

const other = (color: Color): Color => (color === "w" ? "b" : "w")
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

function resolveSide(side: GameSetup["side"]): Color {
  if (side === "white") return "w"
  if (side === "black") return "b"
  return Math.random() < 0.5 ? "w" : "b"
}

function resultTag(outcome: Outcome | null): string {
  if (!outcome) return "*"
  if (outcome.winner === "w") return "1-0"
  if (outcome.winner === "b") return "0-1"
  return "1/2-1/2"
}

export function useChessGame(setup: GameSetup, pace: Pace, engine: GameEngine) {
  const chess = useRef(new Chess()).current
  const [player] = useState(() => resolveSide(setup.side))
  const control = useMemo(() => parseTimeControl(setup.time), [setup.time])
  const [startedAt] = useState(() => Date.now())

  const [position, setPositionState] = useState<Position>(() => ({
    pieces: trackPieces(chess),
    moves: [],
    outcome: null,
    droppedId: null,
  }))
  const positionRef = useRef(position)
  const setPosition = useCallback((next: Position) => {
    positionRef.current = next
    setPositionState(next)
  }, [])
  const history = useRef<TrackedPiece[][]>([])
  const [selected, setSelected] = useState<Square | null>(null)
  const [promotion, setPromotion] = useState<{ from: Square; to: Square; dropped: boolean } | null>(
    null,
  )
  const [ready, setReady] = useState(false)
  const [thinking, setThinking] = useState(false)
  const [engineError, setEngineError] = useState<string | null>(null)

  const clocks = useRef<Clocks>({
    w: control?.initialMs ?? 0,
    b: control?.initialMs ?? 0,
    since: performance.now(),
  })
  const search = useRef(0)

  const turn = chess.turn()
  const outcome = position.outcome
  const canPlay = ready && !outcome && turn === player && !promotion

  const commit = useCallback(
    (move: Move, dropped: boolean) => {
      if (control) {
        const now = performance.now()
        const c = clocks.current
        c[move.color] = c[move.color] - (now - c.since) + control.incrementMs
        c.since = now
      }
      const current = positionRef.current
      history.current.push(current.pieces)
      setPosition({
        pieces: applyTrackedMove(current.pieces, move),
        moves: [...current.moves, move],
        outcome: boardOutcome(chess),
        droppedId: dropped
          ? (current.pieces.find((piece) => piece.square === move.from)?.id ?? null)
          : null,
      })
      setSelected(null)
    },
    [chess, control, setPosition],
  )

  useEffect(() => {
    chess.header(
      "Event",
      "Casual game",
      "Date",
      new Date(startedAt).toISOString().slice(0, 10).replaceAll("-", "."),
      "White",
      player === "w" ? "You" : `Stockfish (${setup.elo})`,
      "Black",
      player === "b" ? "You" : `Stockfish (${setup.elo})`,
    )
    let cancelled = false
    engine
      .newGame(isFullStrength(setup.elo) ? null : setup.elo)
      .then(() => {
        if (cancelled) return
        clocks.current.since = performance.now()
        setReady(true)
      })
      .catch((error: unknown) => {
        if (!cancelled) setEngineError(error instanceof Error ? error.message : String(error))
      })
    return () => {
      cancelled = true
    }
  }, [chess, player, setup.elo, startedAt, engine])

  // Stockfish's turn.
  const moveCount = position.moves.length
  // biome-ignore lint/correctness/useExhaustiveDependencies: each new move is what starts a search
  useEffect(() => {
    if (!ready || outcome || chess.turn() === player) return
    const token = ++search.current
    const started = performance.now()
    const c = clocks.current
    const elapsed = started - c.since
    const moves = chess.history({ verbose: true }).map((move) => move.lan)
    // Given the clock, Stockfish plans for a long game and thinks for 20+ seconds a move, so the
    // app sets the time itself: a slice of what's left, capped so replies stay quick.
    const cap = isFullStrength(setup.elo) ? 3000 : 1500
    const left = control ? c[chess.turn()] - elapsed : Number.POSITIVE_INFINITY
    const budget = control ? left / 40 + control.incrementMs / 2 : cap
    const request = { moves, movetimeMs: Math.round(Math.max(100, Math.min(cap, budget))) }

    setThinking(true)
    engine
      .bestMove(request)
      .then(async (uci) => {
        if (pace === "natural") {
          const wait = 700 + Math.random() * 1100 - (performance.now() - started)
          if (wait > 0) await sleep(wait)
        }
        if (token !== search.current) return
        commit(chess.move(parseUciMove(uci)), false)
      })
      .catch((error: unknown) => {
        if (token === search.current) {
          setEngineError(error instanceof Error ? error.message : String(error))
        }
      })
      .finally(() => {
        if (token === search.current) setThinking(false)
      })

    return () => {
      search.current++
      void engine.stop()
    }
  }, [ready, outcome, moveCount, chess, player, control, pace, commit, setup.elo, engine])

  // Watches for a flag falling. The clocks on screen redraw themselves, so this doesn't re-render.
  useEffect(() => {
    if (!control || !ready || outcome) return
    const id = setInterval(() => {
      const c = clocks.current
      const side = chess.turn()
      if (c[side] - (performance.now() - c.since) <= 0) {
        c[side] = 0
        c.since = performance.now()
        search.current++
        void engine.stop()
        setPosition({ ...positionRef.current, outcome: { kind: "timeout", winner: other(side) } })
      }
    }, 100)
    return () => clearInterval(id)
  }, [control, ready, outcome, chess, setPosition, engine])

  function clockFor(color: Color): number | null {
    if (!control) return null
    const c = clocks.current
    const running = ready && !outcome && chess.turn() === color
    return running ? c[color] - (performance.now() - c.since) : c[color]
  }

  function tryMove(from: Square, to: Square, dropped: boolean): boolean {
    if (!canPlay) return false
    const legal = chess.moves({ square: from, verbose: true }).filter((move) => move.to === to)
    if (legal.length === 0) return false
    if (legal.some((move) => move.promotion)) {
      setPromotion({ from, to, dropped })
      return true
    }
    commit(chess.move({ from, to }), dropped)
    return true
  }

  function promote(piece: PieceSymbol | null) {
    if (promotion && piece) {
      commit(chess.move({ ...promotion, promotion: piece }), promotion.dropped)
    }
    setPromotion(null)
  }

  function pressSquare(square: Square) {
    if (!canPlay) return
    if (selected && selected !== square && tryMove(selected, square, false)) return
    const piece = chess.get(square)
    setSelected(piece?.color === player && selected !== square ? square : null)
  }

  function dropPiece(from: Square, to: Square) {
    tryMove(from, to, true)
  }

  const canTakeBack =
    ready &&
    !outcome &&
    !thinking &&
    turn === player &&
    position.moves.some((m) => m.color === player)

  function takeBack() {
    if (!canTakeBack) return
    let undone = 0
    while (chess.history().length && (undone === 0 || chess.turn() !== player)) {
      chess.undo()
      undone++
    }
    const restored = history.current.splice(history.current.length - undone, undone)[0]
    clocks.current.since = performance.now()
    setSelected(null)
    const current = positionRef.current
    setPosition({
      pieces: restored ?? current.pieces,
      moves: current.moves.slice(0, current.moves.length - undone),
      outcome: null,
      droppedId: null,
    })
  }

  function resign() {
    if (outcome) return
    search.current++
    void engine.stop()
    setPromotion(null)
    setSelected(null)
    setPosition({ ...positionRef.current, outcome: { kind: "resignation", winner: other(player) } })
  }

  function pgn(): string {
    const engine = `Stockfish ${isFullStrength(setup.elo) ? "at full strength" : setup.elo}`
    const date = new Date(startedAt).toISOString().slice(0, 10).replaceAll("-", ".")
    chess.header(
      "Event",
      "Game against Stockfish",
      "Date",
      date,
      "White",
      player === "w" ? "You" : engine,
      "Black",
      player === "b" ? "You" : engine,
      "Result",
      resultTag(outcome),
    )
    return chess.pgn()
  }

  const targets = selected
    ? chess.moves({ square: selected, verbose: true }).map((move) => move.to)
    : []

  let check: Square | null = null
  if (chess.inCheck()) {
    check =
      position.pieces.find((piece) => piece.type === "k" && piece.color === chess.turn())?.square ??
      null
  }

  const last = position.moves.at(-1)

  return {
    player,
    turn,
    setup,
    strength: isFullStrength(setup.elo)
      ? "Full strength"
      : `${setup.elo}, ${strengthLabel(setup.elo)}`,
    control,
    startedAt,
    pieces: position.pieces,
    moves: position.moves,
    droppedId: position.droppedId,
    outcome,
    lastMove: last ? ([last.from, last.to] as const) : null,
    check,
    selected,
    targets,
    ready,
    thinking,
    engineError,
    promotion,
    canPlay,
    canTakeBack,
    clockFor,
    pressSquare,
    dropPiece,
    promote,
    takeBack,
    resign,
    pgn,
    pieceAt: (square: Square) => chess.get(square),
  }
}
