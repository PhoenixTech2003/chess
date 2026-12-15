import { hintLabel, puzzleIris, usePuzzle } from "@chess/core"
import {
  applyTrackedMove,
  askBoard,
  type BoardNote,
  explainMistake,
  type GameReview,
  type IrisEvent,
  type IrisMood,
  type IrisPhase,
  irisBoard,
  type MoveRating,
  moodForPlayerMove,
  parseUciMove,
  RATING_MARK,
  type ReviewedMove,
  type ReviewMode,
  readPgn,
  standingFor,
  type TrackedPiece,
  trackPieces,
  winPercent,
} from "@chess/game"
import type { GameRow } from "@chess/sync"
import { CoachPanel, type CoachTag } from "@chess/ui"
import { type ObservableParam, syncState } from "@legendapp/state"
import { useValue } from "@legendapp/state/react"
import { Link, useNavigate } from "@tanstack/react-router"
import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@ui-sdk/react/alert-dialog"
import { Button } from "@ui-sdk/react/button"
import { Dialog, DialogContent, DialogTitle } from "@ui-sdk/react/dialog"
import { Tabs, TabsList, TabsPanel, TabsTab } from "@ui-sdk/react/tabs"
import { toast } from "@ui-sdk/react/toast"
import { Chess, type Color, type Move, type Square } from "chess.js"
import { useEffect, useMemo, useRef, useState } from "react"
import type { CoachAnalysis, Progress, Puzzle } from "../../../shared/api"
import { AppHeader, Icon } from "../components/AppHeader"
import { AskButton, AskPanel, usePieceInspection } from "../components/AskPanel"
import { DesktopBoard } from "../components/DesktopBoard"
import { ReviewModeMenu } from "../components/ReviewModeMenu"
import { secondaryButton } from "../components/styles"
import { useGame } from "../data/hooks"
import { library } from "../data/library"
import { playEndSound, playMoveSound } from "../game/board-sounds"
import { IrisSpeaker } from "../game/iris-speaker"
import { useSettings } from "../settings"
import { formatDate, opponentOf, outcomeFor } from "./Games"

type Position = { pieces: TrackedPiece[]; check: Square | null }

type Loaded = { game: GameRow; moves: Move[]; positions: Position[] }

const brassButton =
  "inline-flex min-h-11 items-center justify-center rounded-[10px] bg-brass px-4 text-[15px] font-bold text-on-brass hover:bg-brass-hi disabled:opacity-40"

// "Next moment" steps back to an outline while "Find a better move" is the main action.
const quietButton =
  "inline-flex min-h-11 items-center justify-center rounded-[10px] border border-line-strong px-4 text-[15px] font-semibold text-ink-soft hover:bg-hover hover:text-ink disabled:opacity-40"

const TAGS: Record<MoveRating, CoachTag | null> = {
  best: { text: "Great find", tone: "good" },
  good: null,
  pointless: { text: "Pointless", tone: "muted" },
  mistake: { text: "Mistake", tone: "warn" },
  blunder: { text: "Blunder", tone: "bad" },
}

const MARK_CLASS: Partial<Record<MoveRating, string>> = {
  best: "text-[#9ed3b4]",
  pointless: "text-ink-faint",
  mistake: "text-[#e3bc66]",
  blunder: "text-[#f0a097]",
}

const DOT_CLASS: Partial<Record<MoveRating, string>> = {
  best: "bg-[#9ed3b4]",
  pointless: "bg-ink-faint",
  mistake: "bg-[#e3bc66]",
  blunder: "bg-[#f0a097]",
}

function load(game: GameRow): Loaded | null {
  const parsed = readPgn(game.pgn)
  if (!parsed) return null
  const moves = parsed.chess.history({ verbose: true })
  let pieces = trackPieces(new Chess())
  const positions: Position[] = [{ pieces, check: null }]
  for (const move of moves) {
    pieces = applyTrackedMove(pieces, move)
    const king = /[+#]$/.test(move.san)
      ? (pieces.find((piece) => piece.type === "k" && piece.color !== move.color)?.square ?? null)
      : null
    positions.push({ pieces, check: king })
  }
  return { game, moves, positions }
}

/** Moves worth stopping at: the person's errors and finds, or everyone's when we don't know
 * which side they played. */
function isKeyMoment(move: ReviewedMove, player: Color | null, sans: string): boolean {
  if (player && move.color !== player) return false
  if (move.rating === "best") return /x|\+|#/.test(sans)
  return move.rating === "mistake" || move.rating === "blunder"
}

function phaseAt(moves: readonly Move[], ply: number): IrisPhase {
  if (ply < 20) return "opening"
  const taken = moves.slice(0, ply).filter((move) => move.captured && move.captured !== "p").length
  return taken >= 8 ? "endgame" : "middlegame"
}

export function ReviewScreen({ gameId }: { gameId: string }) {
  const ready = useValue(() => syncState(library.games$).isPersistLoaded.get())
  const game = useGame(gameId)
  const review = useValue(() => library.review(gameId))
  const { settings } = useSettings()
  const [requested, setRequested] = useState<ReviewMode | null>(null)
  const [failed, setFailed] = useState(false)
  const generation = useRef(0)
  const [progress, setProgress] = useState<Progress | null>(null)
  const [ply, setPly] = useState(0)
  const loaded = useMemo(() => (game ? load(game) : null), [game])

  // Check the local copy first. A review arriving from sync supersedes the local search.
  const persisted = useValue(() =>
    syncState(library.reviews$[gameId] as ObservableParam).isPersistLoaded.get(),
  )
  const pgn = ready && persisted ? game?.pgn : undefined
  const mode = requested ?? (review ? null : settings.reviewMode)
  function changeMode(next: ReviewMode) {
    generation.current++
    window.api.games.stopReview()
    setProgress(null)
    setFailed(false)
    setRequested(review?.mode === next ? null : next)
  }
  useEffect(() => {
    if (!pgn || !mode || failed) return
    const job = ++generation.current
    let live = true
    void window.api.games
      .review(pgn, mode, (next) => {
        if (live && job === generation.current)
          setProgress((prev) => ({ ...next, preview: next.preview ?? prev?.preview }))
      })
      .then((done) => {
        if (!done || job !== generation.current) return
        if (requested || !library.review(gameId)) library.saveReview(gameId, done)
        if (live) {
          setProgress(null)
          setRequested(null)
        }
      })
      .catch((error: unknown) => {
        if (!live || job !== generation.current) return
        setFailed(true)
        setProgress(null)
        if (library.review(gameId)) setRequested(null)
        toast("Couldn’t review this game", { description: String(error) })
      })
    return () => {
      live = false
      // Let the review finish in the background unless it was synced or deleted.
      if ((!requested && library.review(gameId)) || !library.game(gameId))
        window.api.games.stopReview()
    }
  }, [gameId, pgn, mode, requested, failed])

  if (ready && !game) {
    return (
      <Shell>
        <div className="flex flex-1 flex-col items-center justify-center gap-4">
          <p className="m-0 text-lg text-ink-soft">This game isn’t in your library anymore.</p>
          <Link to="/games" className={secondaryButton}>
            Back to games
          </Link>
        </div>
      </Shell>
    )
  }
  if (!loaded) return <Shell />
  return (
    <ReviewBody
      loaded={loaded}
      review={requested ? null : review}
      mode={mode ?? review?.mode ?? null}
      changeMode={changeMode}
      failed={failed}
      progress={progress}
      ply={ply}
      setPly={setPly}
    />
  )
}

function Shell({ children }: { children?: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col pt-(--header)">
      <AppHeader current="games" />
      {children}
    </div>
  )
}

function ReviewBody({
  mode,
  changeMode,
  failed,
  loaded,
  review,
  progress,
  ply,
  setPly,
}: {
  mode: ReviewMode | null
  changeMode: (next: ReviewMode) => void
  failed: boolean
  loaded: Loaded
  review: GameReview | null
  progress: Progress | null
  ply: number
  setPly: (ply: number) => void
}) {
  const { game, moves, positions } = loaded
  const navigate = useNavigate()
  const { settings } = useSettings()
  const player = game.player
  const last = moves.length
  const visible = review ?? progress?.preview
  const reviewed = visible?.moves[ply - 1] ?? null
  const move = moves[ply - 1] ?? null

  const keys = useMemo(
    () =>
      visible
        ? visible.moves.flatMap((reviewedMove, i) =>
            isKeyMoment(reviewedMove, player, reviewedMove.san) ? [i + 1] : [],
          )
        : [],
    [visible, player],
  )

  const go = useRef(setPly)
  go.current = (next: number) => setPly(Math.max(0, Math.min(last, next)))
  const plyRef = useRef(ply)
  plyRef.current = ply

  // One step forward sounds like the move; jumps stay quiet.
  const previous = useRef(ply)
  useEffect(() => {
    if (settings.boardSounds && move && ply === previous.current + 1) playMoveSound(move)
    previous.current = ply
  }, [ply, move, settings.boardSounds])

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.target instanceof Element && event.target.closest('[role="menu"]')) return
      if (event.target instanceof HTMLElement && event.target.closest("input, textarea")) return
      if (event.defaultPrevented || tryingRef.current) return
      const at = plyRef.current
      const step: Record<string, number> = {
        ArrowLeft: at - 1,
        ArrowRight: at + 1,
        Home: 0,
        End: last,
      }
      const next = step[event.key]
      if (next === undefined) return
      event.preventDefault()
      go.current(next)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [last])

  const coach = useIris({ loaded, review, ply })
  const previewing = !review && !!visible

  const wrong =
    reviewed &&
    (reviewed.rating === "pointless" ||
      reviewed.rating === "mistake" ||
      reviewed.rating === "blunder")
  const best = wrong && reviewed.best ? parseUciMove(reviewed.best) : null
  const showMark =
    reviewed && move && (wrong || (reviewed.rating === "best" && /x|\+|#/.test(move.san)))

  // On one of the person's mistakes they can replay the position and look for the better move.
  const canTry = !!(review && best && reviewed && move && (!player || reviewed.color === player))
  // Stockfish's lines before and after the mistake, for Iris to explain it.
  const [lines, setLines] = useState<{
    ply: number
    before: CoachAnalysis
    after: CoachAnalysis
  } | null>(null)
  useEffect(() => {
    if (!canTry) return
    let live = true
    const lans = moves.slice(0, ply).map((played) => played.lan)
    void Promise.all([
      window.api.coach.analyse(lans.slice(0, -1)),
      window.api.coach.analyse(lans),
    ]).then(([before, after]) => {
      if (live) setLines({ ply, before, after })
    })
    return () => {
      live = false
    }
  }, [canTry, ply, moves])
  const bestLine = useMemo(() => {
    if (!lines || lines.ply !== ply || !reviewed?.best) return null
    // The saved review's best move draws the arrow, so the explanation must be about that move.
    const pv = lines.before.pv[0] === reviewed.best ? lines.before.pv : [reviewed.best]
    return { score: lines.before.score, pv }
  }, [lines, ply, reviewed])
  const explanation = useMemo(
    () =>
      bestLine && move && lines
        ? explainMistake({
            fen: move.before,
            played: move.lan,
            best: bestLine,
            reply: { score: lines.after.score, pv: lines.after.pv },
          })
        : null,
    [bestLine, move, lines],
  )

  const [trying, setTrying] = useState<Puzzle | null>(null)
  const [revealed, setRevealed] = useState(false)
  const [notes, setNotes] = useState<readonly BoardNote[]>([])
  const [asking, setAsking] = useState(false)
  // The moves panel is out of the sidebar, in a floating window.
  const [floating, setFloating] = useState(false)
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new move leaves the retry
  useEffect(() => {
    setTrying(null)
    setRevealed(false)
  }, [ply])
  function startRetry() {
    if (!move || !reviewed?.best) return
    setTrying({
      id: `review:${game.id}:${ply}`,
      source: "mine",
      startFen: move.before,
      lastMove: null,
      solution: [reviewed.best],
      rating: null,
      themes: [],
      label: "",
      url: null,
      line: bestLine ?? undefined,
    })
  }
  const [speaker] = useState(() => new IrisSpeaker())
  useEffect(() => () => speaker.hush(), [speaker])
  const tries = usePuzzle(trying, {
    onMove: (played) => settings.boardSounds && playMoveSound(played),
    onWrong: () => settings.coachVoice && speaker.react(settings.coachVoiceName, "disappointed"),
    onDone: (clean) => {
      if (clean && settings.coachVoice) speaker.react(settings.coachVoiceName, "impressed")
      if (clean && settings.boardSounds) playEndSound("win")
    },
  })
  const retry = trying ? tries : null
  const { selected, inspect } = usePieceInspection(retry?.pieces ?? positions[ply]?.pieces ?? [])
  const retrySelected = retry?.selected ?? selected
  const tryingRef = useRef(false)
  tryingRef.current = !!trying
  const iris = retry
    ? {
        ...puzzleIris(retry.status, "review", retry.hint, ply, retry.explanation),
        pending: false,
        streaming: false,
      }
    : revealed && explanation
      ? {
          mood: "neutral" as const,
          tag: { text: "Here’s the idea", tone: "muted" as const },
          line: [explanation.why, explanation.answer].filter(Boolean).join(" "),
          pending: false,
          streaming: false,
        }
      : coach

  const arrow = best && revealed ? { from: best.from as Square, to: best.to as Square } : null
  const outcome = outcomeFor(game)
  const opponent = opponentOf(game)
  const title = player ? `You vs ${opponent}` : opponent
  const nextKey = keys.find((key) => key > ply) ?? keys[0]

  async function exportPgn() {
    const date = new Date(game.playedAt).toISOString().slice(0, 10)
    if (await window.api.files.savePgn(game.pgn, `chess-${date}.pgn`)) toast("Game saved")
  }

  return (
    <div className="flex h-screen overflow-hidden pt-(--header)">
      <AppHeader current="games" />
      <main className="min-w-0 flex-1 px-[clamp(12px,1.8vw,36px)] py-3">
        <section aria-label="Board" className="flex h-full flex-col gap-2">
          <div className="flex min-w-0 shrink-0 items-center gap-3">
            <Link
              to="/games"
              aria-label="Back to games"
              className="flex size-11 items-center justify-center rounded-lg text-ink-muted hover:bg-hover hover:text-ink"
            >
              <ChevronIcon direction="left" />
            </Link>
            <div className="flex min-w-0 flex-col">
              <h1 className="m-0 truncate text-2xl font-[750] [font-stretch:112%]">{title}</h1>
              <p className="m-0 truncate text-[15px] text-ink-faint">
                {[
                  outcome ?? (game.result === "*" ? "Unfinished" : game.result),
                  `${Math.ceil(last / 2)} moves`,
                  game.opening,
                  formatDate(game.playedAt),
                ]
                  .filter(Boolean)
                  .join(", ")}
              </p>
            </div>
            {!retry && ply > 0 && (
              <Button
                className={`${quietButton} ml-auto shrink-0`}
                onClick={() =>
                  navigate({
                    to: "/",
                    search: {
                      practice: moves
                        .slice(0, ply)
                        .map((m) => m.san)
                        .join(" "),
                    },
                  })
                }
              >
                Practise from here
              </Button>
            )}
          </div>
          <div className="board-stage">
            {retry ? (
              <DesktopBoard
                fitOnRotate
                pieces={retry.pieces}
                orientation={player ?? retry.solver}
                label={`Find a better move for ${retry.solver === "w" ? "White" : "Black"}.`}
                lastMove={retry.lastMove}
                check={retry.check}
                selected={retrySelected}
                targets={retry.targets}
                showCoordinates={settings.showCoordinates}
                showTargets={settings.showLegalMoves}
                droppedId={retry.droppedId}
                arrow={retry.arrow}
                mark={retry.wrongSquare ? { square: retry.wrongSquare, rating: "mistake" } : null}
                canDrag={(piece) => retry.canPlay && piece.color === retry.solver}
                onNotesChange={setNotes}
                onSquarePress={(square) => {
                  inspect(square)
                  retry.pressSquare(square)
                }}
                onPieceDrop={retry.dropPiece}
              />
            ) : (
              <DesktopBoard
                fitOnRotate
                pieces={positions[ply]?.pieces ?? []}
                orientation={player ?? "w"}
                label={
                  move
                    ? `Position after ${Math.ceil(ply / 2)}${move.color === "w" ? "." : "..."} ${move.san}`
                    : "Starting position"
                }
                lastMove={move ? [move.from, move.to] : null}
                check={positions[ply]?.check ?? null}
                showCoordinates={settings.showCoordinates}
                showTargets={false}
                arrow={arrow}
                selected={selected}
                onNotesChange={setNotes}
                onSquarePress={inspect}
                mark={
                  showMark && reviewed && move ? { square: move.to, rating: reviewed.rating } : null
                }
              />
            )}
          </div>
          {retry ? (
            <div className="review-controls flex w-full shrink-0 items-center justify-between gap-3">
              <p className="m-0 min-w-0 truncate text-[15px] text-ink-soft">
                {retry.status === "solved" || retry.status === "finished"
                  ? "That’s the move."
                  : `Find a better move than ${move?.san ?? "that"}.`}
              </p>
              <div className="flex shrink-0 gap-2">
                <Button
                  className={secondaryButton}
                  disabled={!retry.canPlay || retry.hint >= 3}
                  onClick={retry.giveHint}
                >
                  {hintLabel(retry.hint)}
                </Button>
                <Button
                  className={secondaryButton}
                  disabled={!retry.canPlay}
                  onClick={() => void retry.showSolution()}
                >
                  Show me
                </Button>
                <Button className={brassButton} onClick={() => setTrying(null)}>
                  Back to the game
                </Button>
              </div>
            </div>
          ) : (
            <div className="review-controls flex min-h-12 w-full shrink-0 flex-wrap items-center justify-between gap-3">
              {canTry ? (
                <div className="flex gap-2">
                  <Button className={brassButton} onClick={startRetry}>
                    Find a better move
                  </Button>
                  <Button
                    className={secondaryButton}
                    disabled={revealed}
                    onClick={() => setRevealed(true)}
                  >
                    Explain it
                  </Button>
                </div>
              ) : (
                <p className="m-0 min-w-0 truncate text-[15px] text-ink-soft">
                  {move
                    ? `${Math.ceil(ply / 2)}${move.color === "w" ? "." : "..."} ${move.san}`
                    : "Start"}
                </p>
              )}
              <div className="flex shrink-0 gap-1">
                <NavButton
                  label="Start of the game"
                  onClick={() => go.current(0)}
                  disabled={ply === 0}
                >
                  <EdgeIcon direction="left" />
                </NavButton>
                <NavButton
                  label="Previous move"
                  onClick={() => go.current(ply - 1)}
                  disabled={ply === 0}
                >
                  <ChevronIcon direction="left" />
                </NavButton>
                <NavButton
                  label="Next move"
                  onClick={() => go.current(ply + 1)}
                  disabled={ply === last}
                >
                  <ChevronIcon direction="right" />
                </NavButton>
                <NavButton
                  label="End of the game"
                  onClick={() => go.current(last)}
                  disabled={ply === last}
                >
                  <EdgeIcon direction="right" />
                </NavButton>
                <Button
                  className={`ml-1 ${canTry ? quietButton : brassButton}`}
                  disabled={nextKey === undefined}
                  onClick={() => nextKey !== undefined && go.current(nextKey)}
                >
                  Next moment
                </Button>
              </div>
            </div>
          )}
        </section>
      </main>

      <aside
        aria-label={asking ? "Ask Iris" : "Review"}
        className={`flex w-[clamp(360px,34vw,440px)] shrink-0 flex-col bg-panel px-7 pt-7 pb-6 ${asking ? "overflow-hidden" : "overflow-y-auto"}`}
      >
        <AskPanel
          open={asking}
          onClose={() => setAsking(false)}
          mood={iris.mood}
          position={
            retry
              ? {
                  ...retry.position,
                  mode: "retry",
                  notes,
                  you: player ?? retry.solver,
                  orientation: player ?? retry.solver,
                  selected: retrySelected,
                  arrow: retry.arrow,
                  rating: reviewed?.rating,
                  exercise: { ...retry.exercise, original: move?.lan },
                }
              : {
                  ...askBoard(moves[0]?.before ?? new Chess().fen(), moves, ply),
                  mode: "review",
                  notes,
                  you: player,
                  orientation: player ?? "w",
                  selected,
                  rating: reviewed?.rating,
                  arrow,
                }
          }
          navigation={
            retry
              ? undefined
              : {
                  previous: ply > 0 ? () => go.current(ply - 1) : undefined,
                  next: ply < last ? () => go.current(ply + 1) : undefined,
                }
          }
        />
        <div hidden={asking} className="min-h-0 flex-1 flex-col gap-4 [&:not([hidden])]:flex">
          <div className="flex gap-2">
            <ReviewModeMenu
              scope="game"
              value={mode}
              onChange={(next) => {
                setTrying(null)
                setRevealed(false)
                changeMode(next)
              }}
            />
            <Button
              className={secondaryButton}
              aria-label="Export PGN"
              title="Export PGN"
              onClick={exportPgn}
            >
              <DownloadIcon />
            </Button>
            <DeleteButton gameId={game.id} />
          </div>
          {failed && !review && mode ? (
            <Button className={secondaryButton} onClick={() => changeMode(mode)}>
              Retry review
            </Button>
          ) : (
            <CoachPanel
              mood={iris.mood}
              tag={iris.tag}
              line={
                previewing
                  ? "Explore the graph or jump to a key moment. Move ratings may change as I check each position."
                  : iris.line
              }
              pending={iris.pending}
              streaming={iris.streaming}
            />
          )}
          <AskButton onClick={() => setAsking(true)} />
          {visible ? (
            <Summary
              game={game}
              review={visible}
              progress={previewing ? progress : null}
              ply={ply}
              onPick={go.current}
            />
          ) : (
            !failed && <ReviewProgress progress={progress} />
          )}
          {floating ? (
            <div className="flex shrink-0 items-center justify-between gap-3 rounded-xl border border-line bg-well p-3 pl-4">
              <span className="text-[15px] text-ink-faint">
                The moves are in a floating window.
              </span>
              <Button className={quietButton} onClick={() => setFloating(false)}>
                Put back
              </Button>
            </div>
          ) : (
            <MovesPanel
              moves={moves}
              review={visible ?? null}
              keys={keys}
              ply={ply}
              onPick={go.current}
              onMaximise={() => setFloating(true)}
            />
          )}
        </div>
        <FloatingMoves open={floating} onClose={() => setFloating(false)}>
          <MovesPanel
            moves={moves}
            review={visible ?? null}
            keys={keys}
            ply={ply}
            onPick={go.current}
            large
          />
        </FloatingMoves>
      </aside>
    </div>
  )
}

/** Iris talks through the key moments: a recorded reaction, then a line from Gemma, kept so going
 * back to a move shows the same line. */
function useIris({
  loaded,
  review,
  ply,
}: {
  loaded: Loaded
  review: GameReview | null
  ply: number
}) {
  const { settings } = useSettings()
  const { game, moves } = loaded
  const [state, setState] = useState<{
    mood: IrisMood
    tag: CoachTag | null
    line: string
    pending: boolean
    streaming: boolean
  }>({ mood: "neutral", tag: null, line: "", pending: false, streaming: false })
  const lines = useRef(new Map<number, string>())
  const [speaker] = useState(() => new IrisSpeaker())
  useEffect(() => () => speaker.hush(), [speaker])
  const voice = useRef(settings)
  voice.current = settings

  useEffect(() => {
    speaker.hush()
    const player = game.player
    if (!review) {
      lines.current.clear()
      setState({
        mood: "thinking",
        tag: null,
        line: "Give me a second, I’m going through the whole game first.",
        pending: false,
        streaming: false,
      })
      return
    }
    const reviewed = review.moves[ply - 1]
    const move = moves[ply - 1]
    if (!reviewed || !move) {
      const mine = player ? review.accuracy[player] : null
      setState({
        mood:
          mine === null
            ? "neutral"
            : mine >= 85
              ? "impressed"
              : mine >= 70
                ? "neutral"
                : "unimpressed",
        tag: null,
        line:
          mine === null
            ? "Okay, let’s look at this one. Hit *Next moment* and I’ll take you to what mattered."
            : `You played at ${mine}% this game. Hit *Next moment* and I’ll show you where it went.`,
        pending: false,
        streaming: false,
      })
      return
    }

    const mine = player ? reviewed.color === player : true
    const wrong =
      reviewed.rating === "pointless" ||
      reviewed.rating === "mistake" ||
      reviewed.rating === "blunder"
    const sign = reviewed.color === "w" ? 1 : -1
    const moverCp = sign * (review.evals[ply] ?? 0)
    const opponentSlipped =
      !mine && (reviewed.rating === "mistake" || reviewed.rating === "blunder")
    const speaks = mine ? isKeyMoment(reviewed, player, move.san) : opponentSlipped
    const mood: IrisMood = mine
      ? moodForPlayerMove(reviewed.rating, move)
      : opponentSlipped
        ? "smug"
        : "neutral"
    const tag = !speaks
      ? null
      : mine
        ? TAGS[reviewed.rating]
        : { text: "They slipped", tone: "good" as const }

    if (!speaks) {
      setState({
        mood,
        tag: null,
        line: winPercent(moverCp) > 50 ? "Fine. Nothing to see here." : "Mm. Keep going.",
        pending: false,
        streaming: false,
      })
      return
    }

    if (voice.current.coachVoice) speaker.react(voice.current.coachVoiceName, mood)
    const saved = lines.current.get(ply)
    if (saved) {
      setState({ mood, tag, line: saved, pending: false, streaming: false })
      return
    }
    setState({ mood, tag, line: "", pending: true, streaming: false })

    let streak = 0
    for (let i = ply - 1; i >= 0; i -= 2) {
      const earlier = review.moves[i]
      if (!earlier || !["pointless", "mistake", "blunder"].includes(earlier.rating)) break
      streak++
    }
    const event: IrisEvent = {
      mover: mine ? "player" : "engine",
      rating: reviewed.rating,
      standing: standingFor({ cp: -(mine ? moverCp : -moverCp) }),
      // The answer stays hidden until asked for, so she doesn't point at an arrow.
      arrow: false,
      mark: mine,
      phase: phaseAt(moves, ply),
      streak: mine && wrong ? streak : 0,
      // Her better move stays hidden too; what the opponent can now do is fair to mention.
      board: irisBoard({ move, reply: mine ? review.moves[ply]?.best : null }),
    }
    let live = true
    void window.api.coach
      .speak(event, (text) => {
        if (live) setState({ mood, tag, line: text, pending: false, streaming: true })
      })
      .then((line) => {
        if (!live) return
        lines.current.set(ply, line)
        setState({ mood, tag, line, pending: false, streaming: false })
      })
    return () => {
      live = false
    }
  }, [ply, review, moves, game.player, speaker])

  return state
}

function ReviewProgress({ progress }: { progress: Progress | null }) {
  const share = progress?.total ? progress.done / progress.total : 0
  return (
    <section
      role="status"
      className="flex shrink-0 flex-col gap-2 rounded-xl border border-line bg-well p-4"
    >
      <div className="flex justify-between text-[15px]">
        <span className="font-semibold">Stockfish is reviewing every move</span>
        {progress?.total ? (
          <span className="text-ink-faint tabular-nums">
            {progress.done} of {progress.total}
          </span>
        ) : null}
      </div>
      <span aria-hidden="true" className="h-1.5 overflow-hidden rounded-[3px] bg-line-strong">
        <span
          className="block h-full bg-brass transition-[width]"
          style={{ width: `${Math.max(4, share * 100)}%` }}
        />
      </span>
      <span className="text-[13px] text-ink-faint">The full review saves automatically.</span>
    </section>
  )
}

/** The graph of the game and both players' accuracy, in one card. */
function Summary({
  progress,
  game,
  review,
  ply,
  onPick,
}: {
  game: GameRow
  progress: Progress | null
  review: GameReview
  ply: number
  onPick: (ply: number) => void
}) {
  const { evals, moves } = review
  const width = 400
  const x = (i: number) => (evals.length > 1 ? (i / (evals.length - 1)) * width : 0)
  const y = (cp: number) => 100 - winPercent(cp)
  const area = `0,100 ${evals.map((cp, i) => `${x(i).toFixed(1)},${y(cp).toFixed(1)}`).join(" ")} ${width},100`
  const now = evals[ply] ?? 0
  const pawns =
    Math.abs(now) >= 9000 ? "mate" : `${now >= 0 ? "+" : "−"}${(Math.abs(now) / 100).toFixed(1)}`
  const leader = Math.abs(now) < 30 ? "Level" : `${now > 0 ? "White" : "Black"} ${pawns}`
  const sides: { color: Color; name: string }[] = [
    { color: "w", name: game.player === "w" ? "You" : game.white },
    { color: "b", name: game.player === "b" ? "You" : game.black },
  ]
  if (game.player === "b") sides.reverse()

  return (
    <section
      aria-labelledby="graph-title"
      className="flex shrink-0 flex-col gap-2.5 rounded-xl border border-line bg-well p-3.5"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="graph-title" className="m-0 text-[15px] font-[650]">
          {progress ? "Quick preview" : "How it went"}
        </h2>
        <span className="text-sm text-ink-faint tabular-nums">{leader}</span>
      </div>
      <div className="relative">
        {/* biome-ignore lint/a11y/useKeyWithClickEvents: keyboard users have the arrow keys */}
        <svg
          viewBox={`0 0 ${width} 100`}
          preserveAspectRatio="none"
          role="img"
          aria-label="White’s winning chances over the game. Click to jump to a move."
          className="block h-16 w-full cursor-pointer rounded-md bg-[#141a24]"
          onClick={(event) => {
            const box = event.currentTarget.getBoundingClientRect()
            onPick(Math.round(((event.clientX - box.left) / box.width) * (evals.length - 1)))
          }}
        >
          <polygon points={area} fill="#c9d0db" />
          <line
            x1="0"
            y1="50"
            x2={width}
            y2="50"
            stroke="#6b7b98"
            strokeDasharray="4 4"
            vectorEffect="non-scaling-stroke"
          />
          <line
            x1={x(ply)}
            y1="0"
            x2={x(ply)}
            y2="100"
            stroke="#d4a84b"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {moves.map((move, i) =>
          (move.rating === "mistake" || move.rating === "blunder") &&
          (!game.player || move.color === game.player) ? (
            <span
              // biome-ignore lint/suspicious/noArrayIndexKey: a move's place in the game is its identity
              key={i}
              aria-hidden="true"
              className={`pointer-events-none absolute -bottom-1 size-2 -translate-x-1/2 rounded-full ring-2 ring-well ${DOT_CLASS[move.rating]}`}
              style={{ left: `${(x(i + 1) / width) * 100}%` }}
            />
          ) : null,
        )}
      </div>
      {progress ? (
        <div className="mt-1 flex items-center justify-between gap-3 text-sm text-ink-soft">
          <span>Checking positions</span>
          <span className="tabular-nums text-brass">
            {progress.done} of {progress.total}
          </span>
        </div>
      ) : (
        <dl className="m-0 mt-1 grid grid-cols-2 gap-3">
          {sides.map((side) => (
            <div key={side.color} className="flex min-w-0 items-baseline justify-between gap-2">
              <dt className="truncate text-[13px] text-ink-faint">
                {side.name === "You" ? "Your accuracy" : side.name}
              </dt>
              <dd className="m-0 text-xl font-[750] tabular-nums [font-stretch:125%]">
                {review.accuracy[side.color]}%
              </dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  )
}

const RATING_WORD: Record<MoveRating, string> = {
  best: "Great find",
  good: "Good",
  pointless: "Pointless",
  mistake: "Mistake",
  blunder: "Blunder",
}

const moveLabel = (move: Move, ply: number) =>
  `${Math.ceil(ply / 2)}${move.color === "w" ? "." : "..."} ${move.san}`

const MAXIMISE = "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"
const RESTORE = "M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"
const FLOAT = { width: 520, height: 640, margin: 16 }

/**
 * The moves in a window that floats over the page. It isn't modal: the board, the arrow keys and
 * the rest of the review keep working while it's open. Drag it by its title bar.
 */
function FloatingMoves({
  open,
  onClose,
  children,
}: {
  open: boolean
  onClose: () => void
  children: React.ReactNode
}) {
  const [at, setAt] = useState<{ x: number; y: number } | null>(null)
  const grab = useRef<{ dx: number; dy: number } | null>(null)
  // It opens over the board, left of the sidebar, where it was last left.
  const place = at ?? {
    x: Math.max(FLOAT.margin, window.innerWidth - 460 - FLOAT.width - FLOAT.margin * 2),
    y: 96,
  }
  const clamp = (x: number, y: number) => ({
    x: Math.min(Math.max(FLOAT.margin, x), window.innerWidth - 160),
    y: Math.min(Math.max(FLOAT.margin, y), window.innerHeight - 64),
  })

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
      modal={false}
      closeOnOutsidePress={false}
    >
      <DialogContent
        style={{ left: place.x, top: place.y }}
        className="popup fixed z-50 m-0 flex h-[min(640px,calc(100vh-112px))] w-[min(520px,calc(100vw-32px))] flex-col gap-2 rounded-2xl border border-line-strong bg-panel p-3 text-ink shadow-2xl"
      >
        <div
          className="flex cursor-grab touch-none items-center gap-2 select-none active:cursor-grabbing"
          onPointerDown={(event) => {
            if ((event.target as Element).closest("button")) return
            event.currentTarget.setPointerCapture(event.pointerId)
            grab.current = { dx: event.clientX - place.x, dy: event.clientY - place.y }
          }}
          onPointerMove={(event) => {
            if (grab.current) {
              setAt(clamp(event.clientX - grab.current.dx, event.clientY - grab.current.dy))
            }
          }}
          onPointerUp={() => {
            grab.current = null
          }}
        >
          <DialogTitle className="m-0 flex-1 pl-2 text-[17px] font-bold">Moves</DialogTitle>
          <Button
            aria-label="Put the moves back in the sidebar"
            title="Put back in the sidebar"
            onClick={onClose}
            className="flex size-10 items-center justify-center rounded-lg text-ink-muted hover:bg-hover hover:text-ink"
          >
            <Icon path={RESTORE} size={18} />
          </Button>
        </div>
        {children}
      </DialogContent>
    </Dialog>
  )
}

/** The moves and the key moments share the rest of the panel's height, as two tabs; only the
 * list inside scrolls. */
function MovesPanel({
  moves,
  review,
  keys,
  ply,
  onPick,
  onMaximise,
  large = false,
}: {
  moves: readonly Move[]
  review: GameReview | null
  keys: readonly number[]
  ply: number
  onPick: (ply: number) => void
  /** Shows a button that opens the moves in a floating window. */
  onMaximise?: () => void
  /** Bigger rows, for the floating window. */
  large?: boolean
}) {
  const panel = useRef<HTMLDivElement>(null)
  // biome-ignore lint/correctness/useExhaustiveDependencies: scrolls when the current move changes
  useEffect(() => {
    panel.current
      ?.querySelector("[data-selected] [aria-current='step']")
      ?.scrollIntoView({ block: "nearest" })
  }, [ply])

  const rows: number[] = []
  for (let i = 0; i < moves.length; i += 2) rows.push(i)
  const cell = (i: number) => {
    const move = moves[i]
    if (!move) return <span />
    const rating = review?.moves[i]?.rating
    const mark = rating ? RATING_MARK[rating] : null
    return (
      <Button
        aria-current={ply === i + 1 ? "step" : undefined}
        onClick={() => onPick(i + 1)}
        className="flex min-h-8 items-center gap-1 rounded-md px-2 text-left font-semibold hover:bg-hover aria-[current=step]:bg-hover aria-[current=step]:text-brass"
      >
        {move.san}
        {mark && rating && <span className={`text-[13px] ${MARK_CLASS[rating]}`}>{mark}</span>}
      </Button>
    )
  }

  const tab =
    "min-h-10 rounded-lg px-3 text-[15px] font-semibold text-ink-muted hover:text-ink data-selected:bg-hover data-selected:text-ink"
  const list = "min-h-0 flex-1 overflow-y-auto px-2 pb-2 [scrollbar-width:thin]"

  return (
    <Tabs
      ref={panel}
      defaultValue="moves"
      className="flex min-h-40 flex-1 flex-col rounded-xl border border-line bg-well"
    >
      <div className="flex shrink-0 items-center p-2">
        <TabsList aria-label="Moves" className="flex gap-1">
          <TabsTab value="moves" className={tab}>
            Moves
          </TabsTab>
          <TabsTab value="moments" className={tab} disabled={!review}>
            Key moments{review ? ` (${keys.length})` : ""}
          </TabsTab>
        </TabsList>
        {onMaximise && (
          <Button
            aria-label="Open the moves in a floating window"
            title="Open in a floating window"
            onClick={onMaximise}
            className="ml-auto flex size-10 items-center justify-center rounded-lg text-ink-muted hover:bg-hover hover:text-ink"
          >
            <Icon path={MAXIMISE} size={18} />
          </Button>
        )}
      </div>
      <TabsPanel value="moves" className={list}>
        <ol className={`m-0 list-none tabular-nums ${large ? "text-[17px]" : "text-[15px]"}`}>
          {rows.map((i) => (
            <li
              key={i}
              className={`grid items-center gap-1 px-1 ${large ? "grid-cols-[48px_minmax(0,1fr)_minmax(0,1fr)] py-0.5" : "grid-cols-[36px_minmax(0,1fr)_minmax(0,1fr)]"}`}
            >
              <span className="text-ink-dim">{i / 2 + 1}.</span>
              {cell(i)}
              {cell(i + 1)}
            </li>
          ))}
        </ol>
      </TabsPanel>
      <TabsPanel value="moments" className={list}>
        {keys.length === 0 ? (
          <p className="m-0 px-2 py-3 text-[15px] text-ink-faint">No big moments. Clean game.</p>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
            {keys.map((key) => {
              const move = moves[key - 1]
              const rating = review?.moves[key - 1]?.rating
              if (!move || !rating) return null
              return (
                <li key={key}>
                  <Button
                    aria-current={ply === key ? "step" : undefined}
                    onClick={() => onPick(key)}
                    className="flex min-h-10 w-full items-center justify-between gap-3 rounded-lg px-3 text-left hover:bg-hover aria-[current=step]:bg-hover"
                  >
                    <span className="font-semibold tabular-nums">
                      {moveLabel(move, key)}
                      <span className={`ml-1 ${MARK_CLASS[rating]}`}>{RATING_MARK[rating]}</span>
                    </span>
                    <span className={`text-sm ${MARK_CLASS[rating]}`}>{RATING_WORD[rating]}</span>
                  </Button>
                </li>
              )
            })}
          </ul>
        )}
      </TabsPanel>
    </Tabs>
  )
}

function DeleteButton({ gameId }: { gameId: string }) {
  const navigate = useNavigate()
  return (
    <AlertDialog
      onOpenChange={(open, details) => {
        if (open || details.returnValue !== "delete") return
        library.deleteGame(gameId)
        void navigate({ to: "/games" })
      }}
    >
      <AlertDialogTrigger className={secondaryButton} aria-label="Delete game" title="Delete game">
        <Icon path="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7" size={18} />
      </AlertDialogTrigger>
      <AlertDialogBackdrop className="popup fixed inset-0 bg-[rgb(10_14_22/0.6)]" />
      <AlertDialogContent className="popup fixed top-1/2 left-1/2 m-0 w-[400px] -translate-1/2 rounded-2xl border border-line-strong bg-panel p-6 text-ink shadow-2xl">
        <AlertDialogTitle className="m-0 text-xl font-bold">Delete this game?</AlertDialogTitle>
        <AlertDialogDescription className="mt-2 mb-6 text-[15px] text-ink-muted">
          It’s removed from your library, along with its review.
        </AlertDialogDescription>
        <div className="flex justify-end gap-2">
          <AlertDialogClose className={secondaryButton}>Keep it</AlertDialogClose>
          <AlertDialogClose
            value="delete"
            className="inline-flex min-h-12 items-center rounded-[10px] bg-danger px-4 text-[15px] font-bold text-ink hover:opacity-90"
          >
            Delete
          </AlertDialogClose>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  )
}

function NavButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string
  onClick: () => void
  disabled: boolean
  children: React.ReactNode
}) {
  return (
    <Button
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="flex size-11 items-center justify-center rounded-lg text-ink-muted hover:bg-hover hover:text-ink disabled:opacity-35 disabled:hover:bg-transparent"
    >
      {children}
    </Button>
  )
}

const iconProps = {
  width: 18,
  height: 18,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
}

const ChevronIcon = ({ direction }: { direction: "left" | "right" }) => (
  <svg aria-hidden="true" {...iconProps}>
    <path d={direction === "left" ? "m15 18-6-6 6-6" : "m9 18 6-6-6-6"} />
  </svg>
)
const EdgeIcon = ({ direction }: { direction: "left" | "right" }) => (
  <svg aria-hidden="true" {...iconProps}>
    {direction === "left" ? (
      <>
        <path d="M6 5v14" />
        <path d="m18 6-7 6 7 6" />
      </>
    ) : (
      <>
        <path d="M18 5v14" />
        <path d="m6 6 7 6-7 6" />
      </>
    )}
  </svg>
)
const DownloadIcon = () => (
  <svg aria-hidden="true" {...iconProps}>
    <path d="M12 3v12" />
    <path d="m7 10 5 5 5-5" />
    <path d="M5 21h14" />
  </svg>
)
