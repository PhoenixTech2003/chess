import {
  DIFFICULTIES,
  hintLabel,
  kindName,
  type PuzzleKind,
  puzzleIris,
  THEME_WORDS,
  themeInfo,
  useAutoNext,
  usePuzzle,
} from "@chess/core"
import type { BoardNote } from "@chess/game"
import { CoachPanel } from "@chess/ui"
import { Link } from "@tanstack/react-router"
import { Button } from "@ui-sdk/react/button"
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@ui-sdk/react/dialog"
import type { Move } from "chess.js"
import { AnimatePresence, motion } from "motion/react"
import { useCallback, useEffect, useRef, useState } from "react"
import type { Puzzle, PuzzleDifficulty } from "../../../shared/api"
import { AppHeader } from "../components/AppHeader"
import { AskButton, AskPanel, usePieceInspection } from "../components/AskPanel"
import { DesktopBoard } from "../components/DesktopBoard"
import { secondaryButton } from "../components/styles"
import { library } from "../data/library"
import { playEndSound, playMoveSound } from "../game/board-sounds"
import { IrisSpeaker } from "../game/iris-speaker"
import { useSettings } from "../settings"

type Result = "solved" | "missed" | "skipped"

const brassButton =
  "inline-flex min-h-12 items-center justify-center rounded-[10px] bg-brass px-5 text-[15px] font-bold text-on-brass hover:bg-brass-hi disabled:opacity-50"

const RESULT_DOT: Record<Result, string> = {
  solved: "bg-[#9ed3b4]",
  missed: "bg-[#f0a097]",
  skipped: "bg-line-strong",
}

const message = (failure: unknown) =>
  failure instanceof Error
    ? failure.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, "")
    : String(failure)

/** Where the next puzzle comes from. Lichess puzzles are fetched one at a time, two ahead. */
function puzzleSource(kind: PuzzleKind, difficulty: PuzzleDifficulty) {
  if (kind === "mine") {
    let list: Puzzle[] | null = null
    let at = 0
    return async () => {
      if (!list) {
        const all = library.ownPuzzles()
        const stats = library.puzzleStats()
        const solved = new Set(stats.solvedIds)
        const shuffled = all.sort(() => Math.random() - 0.5)
        // The ones not solved yet come first.
        list = [
          ...shuffled.filter((p) => !solved.has(p.id)),
          ...shuffled.filter((p) => solved.has(p.id)),
        ]
      }
      const next = list[at++ % Math.max(1, list.length)]
      if (!next)
        throw new Error("No mistakes to practise yet. Review a game first, then come back.")
      return next
    }
  }
  let chain: Promise<unknown> = Promise.resolve()
  const queue: Promise<Puzzle>[] = []
  const request = () => {
    const puzzle = chain.then(() => window.api.puzzles.next(kind, difficulty))
    chain = puzzle.catch(() => undefined)
    puzzle.catch(() => undefined)
    return puzzle
  }
  return () => {
    const next = queue.shift() ?? request()
    while (queue.length < 2) queue.push(request())
    return next
  }
}

export function PuzzleRunScreen({
  kind,
  difficulty,
}: {
  kind: PuzzleKind
  difficulty: PuzzleDifficulty
}) {
  const { settings } = useSettings()
  const [notes, setNotes] = useState<readonly BoardNote[]>([])
  const [asking, setAsking] = useState(false)
  const [nextPuzzle] = useState(() => puzzleSource(kind, difficulty))
  // Every puzzle this run has shown, and which one is on the board, so scrolling up goes back.
  const [seen, setSeen] = useState<{ list: Puzzle[]; at: number }>({ list: [], at: -1 })
  const puzzle = seen.list[seen.at] ?? null
  const revisiting = seen.at < seen.list.length - 1
  const seenRef = useRef(seen)
  seenRef.current = seen
  const [error, setError] = useState<string | null>(null)
  const [run, setRun] = useState<Result[]>([])
  const [streak, setStreak] = useState<number | null>(null)
  const [seed, setSeed] = useState(0)
  const [speaker] = useState(() => new IrisSpeaker())
  useEffect(() => () => speaker.hush(), [speaker])

  const loading = useRef(false)
  const advance = useCallback(async () => {
    if (loading.current) return
    setError(null)
    const { list, at } = seenRef.current
    if (at < list.length - 1) {
      setSeen({ list, at: at + 1 })
      setSeed((value) => value + 1)
      return
    }
    loading.current = true
    try {
      const next = await nextPuzzle()
      setSeen((current) => ({ list: [...current.list, next], at: current.list.length }))
      setSeed((value) => value + 1)
    } catch (failure) {
      setError(message(failure))
    } finally {
      loading.current = false
    }
  }, [nextPuzzle])

  const autoNext = useAutoNext(settings.puzzleAutoNext)
  const stay = autoNext.cancel
  const previous = useCallback(() => {
    stay()
    const { list, at } = seenRef.current
    if (at <= 0) return
    setError(null)
    setSeen({ list, at: at - 1 })
    setSeed((value) => value + 1)
  }, [stay])

  useEffect(() => {
    void advance()
    setStreak(library.puzzleStats().streak)
  }, [advance])

  const game = usePuzzle(puzzle, {
    onMove: (move: Move) => settings.boardSounds && playMoveSound(move),
    onWrong: () => settings.coachVoice && speaker.react(settings.coachVoiceName, "disappointed"),
    onDone: (clean) => {
      if (!puzzle) return
      // A puzzle seen again is for practice: it doesn't count twice.
      if (revisiting) return
      setRun((current) => [...current, clean ? "solved" : "missed"])
      setStreak((current) => (clean ? (current ?? 0) + 1 : 0))
      library.recordAttempt(puzzle, clean)
      if (clean) {
        if (settings.boardSounds) playEndSound("win")
        if (settings.coachVoice) speaker.react(settings.coachVoiceName, "impressed")
        // A solved puzzle moves on by itself after a few seconds to look at it, unless the
        // person stays; a missed one waits so the answer can sink in.
        if (!asking) autoNext.start(() => void advance())
      }
    },
  })
  const inspection = usePieceInspection(game.pieces)
  const selected = game.selected ?? inspection.selected
  const done = game.status === "solved" || game.status === "finished"

  const skip = useCallback(() => {
    stay()
    if (!done && puzzle && game.status !== "setting-up" && !revisiting)
      setRun((current) => [...current, "skipped"])
    void advance()
  }, [advance, stay, done, puzzle, game.status, revisiting])

  // Scrolling down (or the down arrow) moves on to the next puzzle.
  const lastScroll = useRef(0)
  const keys = useRef({ skip, previous, stay, back: game.back, forward: game.forward })
  keys.current = { skip, previous, stay, back: game.back, forward: game.forward }
  useEffect(() => {
    // ↓ or j: next puzzle. ↑ or k: the one before. ← and →: step through the moves played.
    // Esc: stay on a solved puzzle instead of moving on.
    const actions: Record<string, keyof typeof keys.current> = {
      Escape: "stay",
      ArrowDown: "skip",
      j: "skip",
      ArrowUp: "previous",
      k: "previous",
      ArrowLeft: "back",
      ArrowRight: "forward",
    }
    function onKey(event: KeyboardEvent) {
      if (event.target instanceof Element && event.target.closest('[role="menu"]')) return
      const action = actions[event.key]
      if (!action || event.defaultPrevented || event.target instanceof HTMLInputElement) return
      // Anything but moving on means the person wants to keep looking.
      if (action !== "skip") keys.current.stay()
      // Esc is left alone for popups to close on.
      if (action === "stay") return
      event.preventDefault()
      keys.current[action]()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])
  function onWheel(event: React.WheelEvent) {
    if (settings.board3D) return
    const now = performance.now()
    if (Math.abs(event.deltaY) < 40 || now - lastScroll.current < 900) return
    lastScroll.current = now
    if (event.deltaY > 0) skip()
    else previous()
  }

  const iris = error
    ? { mood: "disappointed" as const, tag: null, line: error }
    : puzzle
      ? puzzleIris(
          game.status,
          puzzle.source === "mine" ? "mine" : "lichess",
          game.hint,
          seed,
          game.explanation,
        )
      : { mood: "thinking" as const, tag: null, line: "Finding you a good one…" }

  // The theme this run is for goes first, then whatever else Lichess tagged it with.
  const themes = [...new Set([kind, ...(puzzle?.themes ?? [])])]
    .filter((theme) => puzzle?.themes.includes(theme))
    .map((theme) => THEME_WORDS[theme])
    .filter(Boolean)
    .slice(0, 3)
    .join(", ")
  const solved = run.filter((result) => result === "solved").length
  const level = DIFFICULTIES.find((item) => item.value === difficulty)?.name
  const board = (
    <DesktopBoard
      fitOnRotate
      pieces={game.pieces}
      orientation={game.solver}
      label={`Puzzle. ${game.solver === "w" ? "White" : "Black"} to move.`}
      lastMove={game.lastMove}
      check={game.check}
      selected={selected}
      targets={game.targets}
      showCoordinates={settings.showCoordinates}
      showTargets={settings.showLegalMoves}
      droppedId={game.droppedId}
      arrow={game.arrow}
      mark={game.wrongSquare ? { square: game.wrongSquare, rating: "mistake" } : null}
      canDrag={(piece) => game.canPlay && piece.color === game.solver}
      onNotesChange={setNotes}
      onSquarePress={(square) => {
        inspection.inspect(square)
        if (!asking || !game.moves.looking) game.pressSquare(square)
      }}
      onPieceDrop={game.dropPiece}
    />
  )

  return (
    <div className="flex h-screen overflow-hidden pt-(--header)">
      <AppHeader current="puzzles" />
      <main className="min-w-0 flex-1 px-[clamp(12px,1.8vw,36px)] py-3">
        <section
          aria-label="Board"
          onWheel={onWheel}
          onPointerDown={stay}
          className="flex h-full flex-col gap-2"
        >
          <div className="flex shrink-0 items-center gap-2">
            <Link
              to="/puzzles"
              aria-label="Choose other puzzles"
              className="flex size-11 items-center justify-center rounded-lg text-ink-muted hover:bg-hover hover:text-ink"
            >
              <svg
                aria-hidden="true"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m15 18-6-6 6-6" />
              </svg>
            </Link>
            <h1
              className="m-0 truncate text-[clamp(18px,1.65vw,24px)] font-[750]"
              title={kindName(kind)}
            >
              {kindName(kind)}
            </h1>
            {kind !== "mine" && <span className="text-[15px] text-ink-faint">{level}</span>}
            {revisiting && (
              <span className="shrink-0 rounded-full bg-line-strong px-2.5 py-0.5 text-[13px] font-semibold text-ink-soft">
                Practice
              </span>
            )}
            <div className="ml-auto flex shrink-0 gap-1">
              <Button
                aria-label="Previous puzzle"
                disabled={seen.at <= 0}
                onClick={previous}
                className="flex size-11 items-center justify-center rounded-lg text-ink-muted hover:bg-hover hover:text-ink disabled:opacity-30"
              >
                <ChevronIcon direction="up" />
              </Button>
              <Button
                aria-label="Next puzzle"
                onClick={skip}
                className="flex size-11 items-center justify-center rounded-lg text-ink-muted hover:bg-hover hover:text-ink"
              >
                <ChevronIcon direction="down" />
              </Button>
            </div>
          </div>
          <div className="board-stage">
            {settings.board3D ? (
              board
            ) : (
              <div className="relative overflow-hidden rounded-lg shadow-xl">
                <AnimatePresence initial={false} mode="popLayout">
                  <motion.div
                    key={puzzle?.id ?? "waiting"}
                    initial={{ y: "100%", opacity: 0.3 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={{ y: "-100%", opacity: 0 }}
                    transition={{ type: "spring", stiffness: 240, damping: 32 }}
                    className="absolute inset-0"
                  >
                    {board}
                  </motion.div>
                </AnimatePresence>
              </div>
            )}
          </div>
        </section>
      </main>

      <aside
        aria-label="Puzzle"
        className="flex w-[clamp(360px,34vw,440px)] shrink-0 flex-col gap-4 overflow-y-auto bg-panel p-[clamp(14px,2vw,28px)] [@media(max-height:720px)]:gap-2 [@media(max-height:720px)]:py-3"
      >
        {puzzle && (
          <AskPanel
            key={seed}
            open={asking && !error}
            onClose={() => setAsking(false)}
            mood={iris.mood}
            position={{
              ...game.position,
              mode: "puzzle",
              notes,
              you: game.solver,
              orientation: game.solver,
              selected,
              arrow: game.arrow,
              replay: game.moves.looking,
              exercise: game.exercise,
            }}
            navigation={{
              previous: game.moves.at > 0 ? game.back : undefined,
              next: game.moves.looking ? game.forward : undefined,
            }}
          />
        )}
        {(!asking || error || !puzzle) && (
          <>
            <CoachPanel
              mood={iris.mood}
              tag={iris.tag}
              line={iris.line}
              pending={false}
              streaming={false}
            />

            {puzzle && !error && (
              <AskButton
                onClick={() => {
                  stay()
                  setAsking(true)
                }}
              />
            )}
            <section
              aria-label="This puzzle"
              className="flex shrink-0 flex-col gap-3 rounded-xl border border-line bg-well p-4"
            >
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="m-0 text-[22px] font-[750] [font-stretch:112%]">
                  {puzzle ? `${game.solver === "w" ? "White" : "Black"} to move` : "Loading…"}
                </h2>
                {puzzle?.rating && (
                  <span className="text-sm text-ink-faint tabular-nums">Rated {puzzle.rating}</span>
                )}
              </div>
              {puzzle && (
                <div className="flex items-center gap-2">
                  <p className="m-0 min-w-0 flex-1 truncate text-sm text-ink-faint">
                    {themes ? `${themes[0]?.toUpperCase()}${themes.slice(1)}. ` : ""}
                    {puzzle.label}
                  </p>
                  <PuzzleDetails puzzle={puzzle} kind={kind} />
                </div>
              )}
              {error ? (
                <Button className={brassButton} onClick={() => void advance()}>
                  Try again
                </Button>
              ) : (
                <div className="grid grid-cols-[1fr_1fr_1.3fr] gap-2">
                  <Button
                    className={secondaryButton}
                    disabled={!game.canPlay || game.hint >= 3}
                    onClick={game.giveHint}
                  >
                    {hintLabel(game.hint)}
                  </Button>
                  <Button
                    className={secondaryButton}
                    disabled={!game.canPlay}
                    onClick={() => void game.showSolution()}
                  >
                    Show me
                  </Button>
                  <Button className={done ? brassButton : secondaryButton} onClick={skip}>
                    {done ? "Next" : "Skip"}
                  </Button>
                </div>
              )}
              <MoveStepper game={game} stay={stay} />
              {autoNext.pending && (
                <div role="status" className="flex items-center gap-3">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line-strong">
                    <div
                      className="h-full origin-left rounded-full bg-brass"
                      style={{ animation: `auto-next ${autoNext.ms}ms linear forwards` }}
                    />
                  </div>
                  <span className="text-sm text-ink-faint">Next puzzle in a moment</span>
                  <Button
                    className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-line-strong px-3 text-sm font-semibold text-ink-soft hover:bg-hover hover:text-ink"
                    onClick={stay}
                  >
                    Stay
                    <kbd className="font-sans text-xs text-ink-dim">Esc</kbd>
                  </Button>
                </div>
              )}
            </section>

            <section
              aria-labelledby="run-title"
              className="flex shrink-0 flex-col gap-3 rounded-xl border border-line bg-well p-4"
            >
              <div className="flex items-baseline justify-between">
                <h2 id="run-title" className="m-0 text-[15px] font-[650]">
                  This run
                </h2>
                <span className="text-sm text-ink-faint tabular-nums">
                  {solved} solved{streak ? `, streak ${streak}` : ""}
                </span>
              </div>
              <div aria-hidden="true" className="flex min-h-3 flex-wrap gap-1.5">
                {run.slice(-30).map((result, i) => (
                  <span
                    // biome-ignore lint/suspicious/noArrayIndexKey: each result's place in the run is its identity
                    key={i}
                    className={`size-3 rounded-full ${RESULT_DOT[result]}`}
                  />
                ))}
              </div>
              <p className="m-0 text-[13px] text-ink-dim">
                {settings.board3D ? "Press" : "Scroll or press"} ↓ and ↑ to move between puzzles, ←
                and → to step through the moves. Solved puzzles move on by themselves.
              </p>
            </section>
          </>
        )}
      </aside>
    </div>
  )
}

/** Everything Lichess tagged the puzzle with, each theme explained, in a dialog. */
function PuzzleDetails({ puzzle, kind }: { puzzle: Puzzle; kind: PuzzleKind }) {
  // The theme this run is for goes first.
  const themes = [...new Set([kind, ...puzzle.themes])]
    .filter((theme) => puzzle.themes.includes(theme))
    .flatMap((theme) => themeInfo(theme) ?? [])
  return (
    <Dialog>
      <DialogTrigger
        aria-label="About this puzzle"
        className="flex size-9 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:bg-hover hover:text-ink"
      >
        <svg
          aria-hidden="true"
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
        </svg>
      </DialogTrigger>
      <DialogBackdrop className="popup fixed inset-0 bg-[rgb(10_13_20/0.72)]" />
      <DialogContent className="popup fixed top-1/2 left-1/2 m-0 flex max-h-[calc(100vh-96px)] w-[520px] max-w-[calc(100vw-48px)] -translate-1/2 flex-col gap-4 rounded-2xl border border-line-strong bg-panel p-7 text-ink shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <DialogTitle className="m-0 text-[22px] font-[750]">About this puzzle</DialogTitle>
            <p className="m-0 text-sm text-ink-faint">
              {puzzle.label}
              {puzzle.rating ? ` · Rated ${puzzle.rating}` : ""}
            </p>
          </div>
          <DialogClose
            aria-label="Close"
            className="flex size-11 shrink-0 items-center justify-center rounded-[10px] text-ink-muted hover:bg-hover"
          >
            <svg
              aria-hidden="true"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </DialogClose>
        </div>
        {themes.length ? (
          <ul className="m-0 flex min-h-0 list-none flex-col gap-2 overflow-y-auto p-0 [scrollbar-width:thin]">
            {themes.map((theme) => (
              <li key={theme.name} className="flex flex-col gap-0.5 rounded-xl bg-well px-4 py-3">
                <span className="text-[15px] font-[650]">{theme.name}</span>
                <span className="text-sm leading-[1.45] text-ink-soft">{theme.about}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="m-0 text-[15px] text-ink-soft">Lichess didn’t tag this one with a theme.</p>
        )}
        {puzzle.url && (
          <p className="m-0 text-[13px] text-ink-dim">
            From the Lichess puzzle database: {puzzle.url}
          </p>
        )}
      </DialogContent>
    </Dialog>
  )
}

function ChevronIcon({ direction }: { direction: "up" | "down" | "left" | "right" }) {
  const path = {
    up: "m6 15 6-6 6 6",
    down: "m6 9 6 6 6-6",
    left: "m15 18-6-6 6-6",
    right: "m9 18 6-6-6-6",
  }
  return (
    <svg
      aria-hidden="true"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={path[direction]} />
    </svg>
  )
}

/** Steps back and forth through the moves played so far, for long puzzles. */
function MoveStepper({ game, stay }: { game: ReturnType<typeof usePuzzle>; stay: () => void }) {
  const { at, total, looking } = game.moves
  if (!total) return null
  const step =
    "flex size-11 items-center justify-center rounded-lg text-ink-muted hover:bg-hover hover:text-ink disabled:opacity-30"
  return (
    <div className="flex flex-wrap items-center justify-center gap-1 border-t border-line pt-2">
      <Button
        aria-label="Move back"
        className={step}
        disabled={at === 0}
        onClick={() => {
          stay()
          game.back()
        }}
      >
        <ChevronIcon direction="left" />
      </Button>
      <span
        aria-live="polite"
        className="min-w-[110px] text-center text-sm text-ink-faint tabular-nums"
      >
        {at === 0 ? "Start" : `Move ${at} of ${total}`}
      </span>
      <Button aria-label="Move forward" className={step} disabled={!looking} onClick={game.forward}>
        <ChevronIcon direction="right" />
      </Button>
      {looking && (
        <Button
          onClick={game.toLive}
          className="min-h-11 rounded-lg px-3 text-sm font-semibold text-brass hover:bg-hover"
        >
          Back to the puzzle
        </Button>
      )}
    </div>
  )
}
