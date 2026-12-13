import type { TimeControlId } from "@chess/game"
import {
  applyTrackedMove,
  boardOutcome,
  isFullStrength,
  type Outcome,
  openingPosition,
  parseTimeControl,
  parseUciMove,
  strengthLabel,
  type TrackedPiece,
} from "@chess/game"
import type { Color, Move, PieceSymbol, Square } from "chess.js"

export type Side = "white" | "random" | "black"
export type GameSetup = {
  elo: number
  side: Side
  time: TimeControlId
  game: number
  opening?: string
}

/** How quickly Stockfish answers: with a human-like pause, or at once. */
export type Pace = "natural" | "instant"

/** The engine the game plays against: a process on desktop and in the terminal, a WebView on phones. */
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

const other = (color: Color): Color => (color === "w" ? "b" : "w")
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const message = (error: unknown) => (error instanceof Error ? error.message : String(error))

function resolveSide(side: Side): Color {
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

/**
 * A game against Stockfish, without any UI framework: the apps read `view()` and call its
 * actions, and `subscribe` says when to draw again. `start()` begins (or resumes) talking to the
 * engine and returns the function that pauses it.
 */
export function createChessGame(setup: GameSetup, initialPace: Pace, engine: GameEngine) {
  const opening = openingPosition(setup.opening ?? "")
  if (!opening || opening.chess.isGameOver()) throw new Error("Invalid starting position")
  const { chess, history, pieces } = opening
  const initialPly = history.length
  const player = resolveSide(setup.side)
  const control = parseTimeControl(setup.time)
  const startedAt = Date.now()
  const listeners = new Set<() => void>()

  let pace = initialPace
  let version = 0
  let position: Position = {
    pieces,
    moves: opening.moves,
    outcome: null,
    droppedId: null,
  }
  let selected: Square | null = null
  let promotion: { from: Square; to: Square; dropped: boolean } | null = null
  let ready = false
  let thinking = false
  let engineError: string | null = null
  let running = false
  let starting = false
  let search = 0
  let flagTimer: ReturnType<typeof setInterval> | undefined
  const clocks = {
    w: control?.initialMs ?? 0,
    b: control?.initialMs ?? 0,
    since: performance.now(),
  }

  function changed() {
    version++
    for (const listener of listeners) listener()
  }

  function stopSearch() {
    search++
    void engine.stop()
    thinking = false
  }

  function canPlay() {
    return ready && !position.outcome && chess.turn() === player && !promotion
  }

  function commit(move: Move, dropped: boolean) {
    if (control) {
      const now = performance.now()
      clocks[move.color] = clocks[move.color] - (now - clocks.since) + control.incrementMs
      clocks.since = now
    }
    history.push(position.pieces)
    position = {
      pieces: applyTrackedMove(position.pieces, move),
      moves: [...position.moves, move],
      outcome: boardOutcome(chess),
      droppedId: dropped
        ? (position.pieces.find((piece) => piece.square === move.from)?.id ?? null)
        : null,
    }
    selected = null
    changed()
    engineTurn()
  }

  function finish(outcome: Outcome) {
    stopSearch()
    selected = null
    promotion = null
    clocks[chess.turn()] = Math.max(0, clockFor(chess.turn()) ?? 0)
    position = { ...position, outcome }
    changed()
  }

  /** Asks Stockfish for a move when it's its turn. */
  function engineTurn() {
    if (!running || !ready || position.outcome || chess.turn() === player) return
    const token = ++search
    const started = performance.now()
    const elapsed = started - clocks.since
    const moves = position.moves.map((move) => move.lan)
    // Given the clock, Stockfish plans for a long game and thinks for 20+ seconds a move, so the
    // app sets the time itself: a slice of what's left, capped so replies stay quick.
    const cap = isFullStrength(setup.elo) ? 3000 : 1500
    const left = control ? clocks[chess.turn()] - elapsed : Number.POSITIVE_INFINITY
    const budget = control ? left / 40 + control.incrementMs / 2 : cap
    const request = { moves, movetimeMs: Math.round(Math.max(100, Math.min(cap, budget))) }

    thinking = true
    changed()
    engine
      .bestMove(request)
      .then(async (uci) => {
        if (pace === "natural") {
          const wait = 700 + Math.random() * 1100 - (performance.now() - started)
          if (wait > 0) await sleep(wait)
        }
        if (token !== search) return
        thinking = false
        commit(chess.move(parseUciMove(uci)), false)
      })
      .catch((error: unknown) => {
        if (token !== search) return
        thinking = false
        engineError = message(error)
        changed()
      })
  }

  // Watches for a flag falling; the clocks on screen redraw themselves through `clockFor`.
  function watchFlags() {
    clearInterval(flagTimer)
    if (!control) return
    flagTimer = setInterval(() => {
      if (!ready || position.outcome) return
      const side = chess.turn()
      if (clocks[side] - (performance.now() - clocks.since) <= 0) {
        clocks[side] = 0
        clocks.since = performance.now()
        finish({ kind: "timeout", winner: other(side) })
      }
    }, 100)
  }

  function start(): () => void {
    running = true
    watchFlags()
    if (ready) engineTurn()
    else if (!starting) {
      starting = true
      engine
        .newGame(isFullStrength(setup.elo) ? null : setup.elo)
        .then(() => {
          starting = false
          if (!running) return
          clocks.since = performance.now()
          ready = true
          changed()
          engineTurn()
        })
        .catch((error: unknown) => {
          starting = false
          engineError = message(error)
          changed()
        })
    }
    return () => {
      running = false
      clearInterval(flagTimer)
      stopSearch()
    }
  }

  function tryMove(from: Square, to: Square, dropped: boolean): boolean {
    if (!canPlay()) return false
    const legal = chess.moves({ square: from, verbose: true }).filter((move) => move.to === to)
    if (legal.length === 0) return false
    if (legal.some((move) => move.promotion)) {
      promotion = { from, to, dropped }
      changed()
      return true
    }
    commit(chess.move({ from, to }), dropped)
    return true
  }

  function canTakeBack() {
    return (
      ready &&
      !position.outcome &&
      !thinking &&
      chess.turn() === player &&
      position.moves.some((move, i) => i >= initialPly && move.color === player)
    )
  }

  function clockFor(color: Color): number | null {
    if (!control) return null
    const live = ready && !position.outcome && chess.turn() === color
    return live ? clocks[color] - (performance.now() - clocks.since) : clocks[color]
  }

  function pgn(): string {
    const name = `Stockfish ${isFullStrength(setup.elo) ? "at full strength" : setup.elo}`
    const date = new Date(startedAt).toISOString().slice(0, 10).replaceAll("-", ".")
    chess.header(
      "Event",
      "Game against Stockfish",
      "Date",
      date,
      "White",
      player === "w" ? "You" : name,
      "Black",
      player === "b" ? "You" : name,
      "Result",
      resultTag(position.outcome),
    )
    return chess.pgn()
  }

  const actions = {
    pressSquare(square: Square) {
      if (!canPlay()) return
      if (selected && selected !== square && tryMove(selected, square, false)) return
      const piece = chess.get(square)
      selected = piece?.color === player && selected !== square ? square : null
      changed()
    },
    dropPiece(from: Square, to: Square) {
      tryMove(from, to, true)
    },
    /** Plays a move typed in SAN ("Nf3") or UCI ("g1f3"). Returns whether it was legal. */
    playMove(text: string): boolean {
      if (!canPlay()) return false
      const legal = chess.moves({ verbose: true })
      const typed = text.trim()
      const move =
        legal.find((m) => m.san === typed || m.san.replace(/[+#]/g, "") === typed) ??
        legal.find((m) => m.lan === typed.toLowerCase())
      if (!move) return false
      commit(chess.move(move.san), false)
      return true
    },
    promote(piece: PieceSymbol | null) {
      const pending = promotion
      promotion = null
      if (pending && piece) commit(chess.move({ ...pending, promotion: piece }), pending.dropped)
      else changed()
    },
    takeBack() {
      if (!canTakeBack()) return
      let undone = 0
      while (
        position.moves.length - undone > initialPly &&
        (undone === 0 || chess.turn() !== player)
      ) {
        chess.undo()
        undone++
      }
      const restored = history.splice(history.length - undone, undone)[0]
      clocks.since = performance.now()
      selected = null
      position = {
        pieces: restored ?? position.pieces,
        moves: position.moves.slice(0, position.moves.length - undone),
        outcome: null,
        droppedId: null,
      }
      changed()
    },
    resign() {
      if (position.outcome) return
      promotion = null
      selected = null
      finish({ kind: "resignation", winner: other(player) })
    },
    setPace(next: Pace) {
      pace = next
    },
  }

  /** Everything the screen shows, worked out from the current state. */
  function view() {
    const turn = chess.turn()
    const targets = selected
      ? chess.moves({ square: selected, verbose: true }).map((move) => move.to)
      : []
    const check = chess.inCheck()
      ? (position.pieces.find((piece) => piece.type === "k" && piece.color === turn)?.square ??
        null)
      : null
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
      initialPly,
      piecesAt: (ply: number) => history[ply] ?? position.pieces,
      pieces: position.pieces,
      moves: position.moves,
      droppedId: position.droppedId,
      outcome: position.outcome,
      lastMove: last ? ([last.from, last.to] as const) : null,
      check,
      selected,
      targets,
      ready,
      thinking,
      engineError,
      promotion,
      canPlay: canPlay(),
      canTakeBack: canTakeBack(),
      clockFor,
      pgn,
      pieceAt: (square: Square) => chess.get(square),
      ...actions,
    }
  }

  return {
    ...actions,
    start,
    view,
    clockFor,
    pgn,
    version: () => version,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}

export type ChessGame = ReturnType<typeof createChessGame>
export type ChessGameView = ReturnType<ChessGame["view"]>
