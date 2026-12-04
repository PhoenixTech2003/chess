import { useChessGame } from "@chess/core"
import { gameFromPgn, materialAdvantage, type Outcome, outcomeTitle } from "@chess/game"
import { Board, CoachPanel, MoveList, PlayerCard, pieceName } from "@chess/ui"
import { Link } from "@tanstack/react-router"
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
import {
  Dialog,
  DialogBackdrop,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@ui-sdk/react/dialog"
import { Switch, SwitchThumb } from "@ui-sdk/react/switch"
import { toast } from "@ui-sdk/react/toast"
import { Toggle } from "@ui-sdk/react/toggle"
import type { Color, PieceSymbol } from "chess.js"
import { motion } from "motion/react"
import { useEffect, useMemo, useRef, useState } from "react"
import { AppHeader, navLink } from "../components/AppHeader"
import { primaryButton, secondaryButton } from "../components/styles"
import { library } from "../data/library"
import { playEndSound, playMoveSound } from "../game/board-sounds"
import { useCoach } from "../game/useCoach"
import type { GameSetup } from "../router"
import { useSettings } from "../settings"

type Game = ReturnType<typeof useChessGame>

export function GameScreen({ setup }: { setup: GameSetup }) {
  const { settings, update } = useSettings()
  const game = useChessGame(setup, settings.pace, window.api.engine)
  const coach = useCoach({
    enabled: settings.coach,
    voice: settings.coachVoice,
    voiceName: settings.coachVoiceName,
    moves: game.moves,
    player: game.player,
    over: game.outcome !== null,
  })
  const [orientation, setOrientation] = useState<Color>(game.player)
  const savedId = useBoardSoundsAndSaving(game, settings.boardSounds)

  useEffect(() => {
    if (game.engineError) toast("Stockfish isn’t available", { description: game.engineError })
  }, [game.engineError])

  const engineColor: Color = game.player === "w" ? "b" : "w"
  const material = useMemo(() => materialAdvantage(game.pieces), [game.pieces])
  const timeText = game.control ? `${game.control.label} clock` : "untimed"

  return (
    <div className="flex h-screen flex-col overflow-hidden">
      <AppHeader
        middle={
          <p className="m-0 text-[15px] text-ink-muted">
            Stockfish at {game.strength}, {timeText}
          </p>
        }
        end={
          <>
            <label className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg px-3 text-[15px] text-ink hover:bg-hover">
              Iris
              <Switch
                checked={settings.coach}
                onCheckedChange={(checked) => update({ coach: checked })}
                className="relative h-6 w-10 shrink-0 rounded-full bg-line-strong transition-colors data-checked:bg-brass motion-reduce:transition-none"
              >
                <SwitchThumb className="absolute top-[3px] left-[3px] size-[18px] rounded-full bg-ink transition-transform data-checked:translate-x-4 data-checked:bg-on-brass motion-reduce:transition-none" />
              </Switch>
            </label>
            {settings.coach && (
              <Toggle
                pressed={settings.coachVoice}
                onPressedChange={(pressed) => update({ coachVoice: pressed })}
                aria-label="Iris’s voice"
                className="flex size-11 items-center justify-center rounded-lg text-ink-faint hover:bg-hover data-pressed:text-brass"
              >
                <SpeakerIcon on={settings.coachVoice} />
              </Toggle>
            )}
            <Link to="/games" className={navLink}>
              Games
            </Link>
            <Link to="/settings" className={navLink}>
              Settings
            </Link>
            <Link to="/" className={navLink}>
              New game
            </Link>
          </>
        }
      />

      {/* The board takes the largest square the window allows beside a fixed-width panel, and the
          panel matches its height, so nothing the panel shows can move the board or scroll the page. */}
      <main className="min-h-0 flex-1 px-10 pt-8 pb-14 [container-type:size]">
        <div className="flex h-full items-center justify-center gap-10 [--board:min(100cqh,100cqw_-_440px,880px)]">
          <div className="size-(--board) shrink-0">
            <Board
              pieces={game.pieces}
              orientation={orientation}
              label={boardLabel(game)}
              selected={game.selected}
              targets={game.targets}
              lastMove={settings.highlightLastMove ? game.lastMove : null}
              check={game.check}
              showCoordinates={settings.showCoordinates}
              showTargets={settings.showLegalMoves}
              droppedId={game.droppedId}
              arrow={coach.arrow}
              mark={coach.mark}
              canDrag={(piece) => game.canPlay && piece.color === game.player}
              onSquarePress={game.pressSquare}
              onPieceDrop={game.dropPiece}
            />
          </div>

          <div className="h-(--board) w-[400px] shrink-0">
            {game.outcome ? (
              <ResultPanel game={game} outcome={game.outcome} savedId={savedId} />
            ) : (
              <aside aria-label="Game" className="flex h-full flex-col gap-4">
                <PlayerCard
                  name="Stockfish"
                  detail={game.thinking ? `${game.strength}, thinking` : game.strength}
                  color={engineColor}
                  readClock={game.control ? () => game.clockFor(engineColor) ?? 0 : null}
                  advantage={material[engineColor]}
                  active={game.ready && game.turn === engineColor}
                />
                {settings.coach && (
                  <CoachPanel
                    mood={coach.mood}
                    tag={coach.tag}
                    line={coach.line}
                    pending={coach.pending}
                    streaming={coach.streaming}
                  />
                )}
                <section
                  aria-labelledby="moves-title"
                  className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-line bg-well"
                >
                  <h2
                    id="moves-title"
                    className="m-0 px-[18px] pt-3.5 pb-2.5 text-[15px] font-semibold text-ink-muted"
                  >
                    Moves
                  </h2>
                  <MoveList sans={game.moves.map((move) => move.san)} className="flex-1" />
                </section>
                <p
                  role="status"
                  className="m-0 min-h-[2lh] shrink-0 px-1 text-[15px] text-ink-muted"
                >
                  {statusText(game)}{" "}
                  {game.engineError && (
                    <Link to="/settings" className="text-brass">
                      Open settings
                    </Link>
                  )}
                </p>
                <PlayerCard
                  name="You"
                  detail={`${game.player === "w" ? "White" : "Black"}${game.turn === game.player && game.ready ? ", your move" : ""}`}
                  color={game.player}
                  readClock={game.control ? () => game.clockFor(game.player) ?? 0 : null}
                  advantage={material[game.player]}
                  active={game.ready && game.turn === game.player}
                />
                <div className="grid shrink-0 grid-cols-3 gap-2">
                  <Button
                    className={secondaryButton}
                    disabled={!game.canTakeBack}
                    onClick={game.takeBack}
                  >
                    <UndoIcon />
                    Take back
                  </Button>
                  <Button
                    className={secondaryButton}
                    onClick={() => setOrientation((side) => (side === "w" ? "b" : "w"))}
                  >
                    <FlipIcon />
                    Flip board
                  </Button>
                  <ResignButton confirm={settings.confirmResign} onResign={game.resign} />
                </div>
              </aside>
            )}
          </div>
        </div>
      </main>

      <PromotionDialog open={game.promotion !== null} color={game.player} onChoose={game.promote} />
    </div>
  )
}

const resignClass =
  "inline-flex min-h-12 items-center justify-center gap-2 whitespace-nowrap rounded-[10px] border border-danger-line px-3 text-[15px] font-semibold text-danger hover:bg-hover"

function ResignButton({ confirm, onResign }: { confirm: boolean; onResign: () => void }) {
  if (!confirm) {
    return (
      <Button className={resignClass} onClick={onResign}>
        <FlagIcon />
        Resign
      </Button>
    )
  }
  return (
    <AlertDialog
      onOpenChange={(open, details) => {
        if (!open && details.returnValue === "confirm") onResign()
      }}
    >
      <AlertDialogTrigger className={resignClass}>
        <FlagIcon />
        Resign
      </AlertDialogTrigger>
      <AlertDialogBackdrop className="popup fixed inset-0 bg-[rgb(10_14_22/0.6)]" />
      <AlertDialogContent className="popup fixed top-1/2 left-1/2 m-0 -translate-1/2 w-[400px] rounded-2xl border border-line-strong bg-panel p-6 text-ink shadow-2xl">
        <AlertDialogTitle className="m-0 text-xl font-bold">Resign this game?</AlertDialogTitle>
        <AlertDialogDescription className="mt-2 mb-6 text-[15px] text-ink-muted">
          Stockfish wins and the game ends. You can’t take this back.
        </AlertDialogDescription>
        <div className="flex justify-end gap-2">
          <AlertDialogClose className={secondaryButton}>Keep playing</AlertDialogClose>
          <AlertDialogClose value="confirm" className={resignClass}>
            Resign
          </AlertDialogClose>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  )
}

const PROMOTIONS: readonly PieceSymbol[] = ["q", "r", "b", "n"]
const GLYPHS: Record<string, string> = { q: "♛︎", r: "♜︎", b: "♝︎", n: "♞︎" }

function PromotionDialog({
  open,
  color,
  onChoose,
}: {
  open: boolean
  color: Color
  onChoose: (piece: PieceSymbol | null) => void
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onChoose(null)}>
      <DialogBackdrop className="popup fixed inset-0 bg-[rgb(10_14_22/0.6)]" />
      <DialogContent className="popup fixed top-1/2 left-1/2 m-0 -translate-1/2 rounded-2xl border border-line-strong bg-panel p-6 text-ink shadow-2xl">
        <DialogTitle className="m-0 text-xl font-bold">Promote your pawn</DialogTitle>
        <DialogDescription className="mt-1.5 mb-5 text-[15px] text-ink-muted">
          Pick the piece it becomes. Escape cancels the move.
        </DialogDescription>
        <div className="grid grid-cols-4 gap-2">
          {PROMOTIONS.map((piece) => (
            <Button
              key={piece}
              aria-label={pieceName({ color, type: piece })}
              onClick={() => onChoose(piece)}
              className="flex size-20 items-center justify-center rounded-xl bg-well hover:bg-hover"
            >
              <span
                aria-hidden="true"
                data-slot="chessboard-piece"
                data-color={color}
                className="text-[56px]!"
              >
                {GLYPHS[piece]}
              </span>
            </Button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}

/** Plays a sound for each new move and the game's end, and saves the game once it's over. */
function useBoardSoundsAndSaving(game: Game, sounds: boolean): string | null {
  const [savedId, setSavedId] = useState<string | null>(null)
  const heard = useRef(0)
  const last = game.moves.at(-1)
  useEffect(() => {
    if (last && game.moves.length > heard.current && sounds) playMoveSound(last)
    heard.current = game.moves.length
  }, [last, game.moves.length, sounds])

  const latest = useRef(game)
  latest.current = game
  const { outcome } = game
  // Only the game ending plays the sound and saves it, not switching sounds on afterwards.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs once per outcome
  useEffect(() => {
    if (!outcome) return
    const { player, moves, pgn } = latest.current
    if (sounds) {
      playEndSound(outcome.winner === null ? "draw" : outcome.winner === player ? "win" : "loss")
    }
    if (moves.length < 2) return
    const info = gameFromPgn({
      pgn: pgn(),
      source: "here",
      key: `here:${crypto.randomUUID()}`,
      player,
      playedAt: Date.now(),
    })
    if (info) setSavedId(library.addGames([info]).added[0] ?? null)
  }, [outcome])
  return savedId
}

function ResultPanel({
  game,
  outcome,
  savedId,
}: {
  game: Game
  outcome: Outcome
  savedId: string | null
}) {
  const moves = Math.ceil(game.moves.length / 2)
  const minutes = Math.max(1, Math.round((Date.now() - game.startedAt) / 60_000))

  async function savePgn() {
    const date = new Date(game.startedAt).toISOString().slice(0, 10)
    const saved = await window.api.files.savePgn(game.pgn(), `chess-${date}.pgn`)
    if (saved) toast("Game saved")
  }

  return (
    <motion.section
      aria-labelledby="result-title"
      initial={{ opacity: 0, x: 32 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ type: "spring", stiffness: 260, damping: 30 }}
      className="flex h-full flex-col justify-center gap-8 overflow-x-hidden overflow-y-auto"
    >
      <div className="flex flex-col gap-3">
        <h1
          id="result-title"
          className="m-0 text-[44px] leading-[1.02] font-[820] tracking-[-0.03em] text-balance [font-stretch:112%]"
        >
          {outcomeTitle(outcome)}
        </h1>
        <p className="m-0 text-[19px] leading-[1.45] text-ink-soft">
          {resultSentence(game, outcome)}
        </p>
      </div>

      <dl className="m-0 grid grid-cols-2 gap-px overflow-hidden rounded-xl bg-line">
        <Fact term="You played" value={game.player === "w" ? "White" : "Black"} />
        <Fact term="Stockfish strength" value={game.strength} />
        <Fact term="Clock" value={game.control ? game.control.label : "Untimed"} />
        <Fact term="Game length" value={`${moves} move${moves === 1 ? "" : "s"}, ${minutes} min`} />
      </dl>

      <div className="flex flex-col gap-2.5">
        <Link to="/game" search={{ ...game.setup, game: Date.now() }} className={primaryButton}>
          Play again
        </Link>
        <div className="grid grid-cols-2 gap-2.5">
          <Link to="/" className={secondaryButton}>
            Change strength
          </Link>
          <Button className={secondaryButton} onClick={savePgn}>
            <DownloadIcon />
            Save PGN
          </Button>
        </div>
        {savedId !== null && (
          <Link to="/games/$gameId" params={{ gameId: savedId }} className={secondaryButton}>
            Review with Iris
          </Link>
        )}
      </div>
    </motion.section>
  )
}

function Fact({ term, value }: { term: string; value: string }) {
  return (
    <div className="bg-well px-[18px] py-4">
      <dt className="text-[13px] text-ink-faint">{term}</dt>
      <dd className="m-0 mt-1 text-lg font-[650] tabular-nums">{value}</dd>
    </div>
  )
}

function boardLabel(game: Game): string {
  const side = game.player === "w" ? "White" : "Black"
  const last = game.moves.at(-1)
  return `Chessboard. You play ${side}.${last ? ` Last move ${last.san}.` : ""}`
}

function statusText(game: Game): string {
  if (game.engineError) return "Stockfish couldn’t start. Check where it’s installed."
  if (!game.ready) return "Starting Stockfish…"
  if (game.thinking) return "Stockfish is thinking."
  if (game.turn !== game.player) return ""
  if (game.selected) {
    const piece = game.pieceAt(game.selected)
    const count = game.targets.length
    const name = piece ? pieceName(piece).split(" ")[1] : "piece"
    return `The ${name} on ${game.selected} can go to ${count} square${count === 1 ? "" : "s"}.`
  }
  return game.check ? "You’re in check." : "Your move."
}

function resultSentence(game: Game, outcome: Outcome): string {
  const youWon = outcome.winner === game.player
  const last = game.moves.at(-1)
  const moveNumber = Math.ceil(game.moves.length / 2)
  switch (outcome.kind) {
    case "checkmate":
      return youWon
        ? `You won with ${last?.san ?? "mate"} on move ${moveNumber}.`
        : `Stockfish won with ${last?.san ?? "mate"} on move ${moveNumber}.`
    case "timeout":
      return youWon ? "Stockfish ran out of time. You win." : "Your clock ran out. Stockfish wins."
    case "resignation":
      return `You resigned on move ${Math.max(1, moveNumber)}. Stockfish wins.`
    case "stalemate":
      return "The side to move has no legal move and isn’t in check, so the game is drawn."
    case "repetition":
      return "The same position came up three times, so the game is drawn."
    case "fifty-moves":
      return "Fifty moves passed without a capture or a pawn move, so the game is drawn."
    case "insufficient-material":
      return "Neither side has enough pieces left to checkmate, so the game is drawn."
  }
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

function UndoIcon() {
  return (
    <svg {...iconProps} aria-hidden="true">
      <path d="M9 14 4 9l5-5" />
      <path d="M4 9h11a5 5 0 0 1 0 10h-3" />
    </svg>
  )
}

function FlipIcon() {
  return (
    <svg {...iconProps} aria-hidden="true">
      <path d="M7 4v16" />
      <path d="m3 8 4-4 4 4" />
      <path d="M17 20V4" />
      <path d="m21 16-4 4-4-4" />
    </svg>
  )
}

function FlagIcon() {
  return (
    <svg {...iconProps} aria-hidden="true">
      <path d="M5 21V4" />
      <path d="M5 4h12l-2 4 2 4H5" />
    </svg>
  )
}

function DownloadIcon() {
  return (
    <svg {...iconProps} aria-hidden="true">
      <path d="M12 4v11" />
      <path d="m7 10 5 5 5-5" />
      <path d="M5 20h14" />
    </svg>
  )
}

function SpeakerIcon({ on }: { on: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" />
      {on ? (
        <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />
      ) : (
        <path d="M16 9.5l5 5M21 9.5l-5 5" />
      )}
    </svg>
  )
}
