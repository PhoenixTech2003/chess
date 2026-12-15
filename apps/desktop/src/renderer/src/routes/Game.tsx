import { type CoachVoice, useChessGame, useCoach } from "@chess/core"
import {
  askBoard,
  type BoardNote,
  gameFromPgn,
  type Outcome,
  openingName,
  outcomeTitle,
} from "@chess/game"
import { CoachPanel, pieceName } from "@chess/ui"
import { Link, useNavigate } from "@tanstack/react-router"
import { Button } from "@ui-sdk/react/button"
import { toast } from "@ui-sdk/react/toast"
import { Toggle } from "@ui-sdk/react/toggle"
import { type Color, DEFAULT_POSITION } from "chess.js"
import { motion } from "motion/react"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import type { IrisVoice } from "../../../shared/api"
import { AppHeader, Icon, SpeakerIcon, toolButton } from "../components/AppHeader"
import { AskButton, AskPanel, usePieceInspection } from "../components/AskPanel"
import { ExitButton } from "../components/ExitButton"
import { MoveEntry } from "../components/MoveEntry"
import { MoveHistory } from "../components/MoveHistory"
import { PlayBoard } from "../components/PlayBoard"
import { PromotionDialog } from "../components/PromotionDialog"
import { primaryButton, secondaryButton } from "../components/styles"
import { library } from "../data/library"
import { playEndSound, playMoveSound } from "../game/board-sounds"
import { IrisSpeaker } from "../game/iris-speaker"
import type { GameSetup } from "../router"
import { useSettings } from "../settings"

type Game = ReturnType<typeof useChessGame>

export function GameScreen({ setup }: { setup: GameSetup }) {
  const { settings, update } = useSettings()
  const navigate = useNavigate()
  const game = useChessGame(setup, settings.pace, window.api.engine)
  const [notes, setNotes] = useState<readonly BoardNote[]>([])
  const [asking, setAsking] = useState(false)
  const [focus, setFocus] = useState(false)
  const voice = useVoice(!focus && settings.coachVoice ? settings.coachVoiceName : null)
  const coach = useCoach({
    enabled: settings.coach,
    api: window.api.coach,
    voice,
    moves: game.moves,
    player: game.player,
    over: game.outcome !== null,
  })
  const [orientation, setOrientation] = useState<Color>(game.player)
  const savedId = useBoardSoundsAndSaving(game, settings.boardSounds)

  useEffect(() => {
    if (game.engineError) toast("Stockfish isn’t available", { description: game.engineError })
  }, [game.engineError])

  const [cursor, setCursor] = useState<number | null>(null)
  const length = game.moves.length
  const ply = game.outcome ? length : (cursor ?? length)
  const live = ply === length
  const pieces = game.piecesAt(ply)
  const inspection = usePieceInspection(pieces)
  const selected = live ? (game.selected ?? inspection.selected) : inspection.selected
  const last = game.moves[ply - 1]
  const check = live
    ? game.check
    : last?.san.endsWith("+")
      ? pieces.find((piece) => piece.type === "k" && piece.color !== last.color)?.square
      : null
  const remark = coach.history.find((r) => r.ply === ply)
  const sans = useMemo(() => game.moves.map((move) => move.san), [game.moves])
  const opening = openingName(sans.slice(0, ply))
  const replayLabel = last ? `After ${last.san}` : "Starting position"
  const focused = focus && !game.outcome && !game.engineError
  const seek = useCallback(
    (index: number) => {
      setCursor(index >= length ? null : Math.max(0, index))
    },
    [length],
  )

  useEffect(() => {
    function key(event: KeyboardEvent) {
      if (event.target instanceof Element && event.target.closest('[role="menu"]')) return
      if (
        event.defaultPrevented ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        game.outcome ||
        game.promotion ||
        document.querySelector('[role="alertdialog"][data-open]')
      )
        return
      if (event.key === "Escape") {
        setFocus(false)
        seek(length)
        return
      }
      if (
        event.target instanceof HTMLElement &&
        event.target.closest("input, [role=grid], [role=alertdialog]")
      )
        return
      if (focused) return
      const keys: Record<string, number> = {
        ArrowLeft: ply - 1,
        ArrowRight: ply + 1,
        Home: 0,
        End: length,
      }
      const index = keys[event.key]
      if (index !== undefined) {
        event.preventDefault()
        seek(index)
      }
    }
    window.addEventListener("keydown", key)
    return () => window.removeEventListener("keydown", key)
  }, [focused, game.outcome, game.promotion, length, ply, seek])

  return (
    <div className="play-space" data-focus={focused ? "" : undefined}>
      <AppHeader>
        <ExitButton
          action="leave"
          confirm={!game.outcome && length > game.initialPly}
          onExit={() => navigate({ to: "/" })}
        />
        <Button
          className={toolButton}
          onClick={() => setOrientation((side) => (side === "w" ? "b" : "w"))}
        >
          <Icon path="M7 4v16M3 8l4-4 4 4M17 20V4M21 16l-4 4-4-4" /> Flip
        </Button>
        {!game.outcome && (
          <>
            <Toggle
              className={toolButton}
              pressed={focused}
              disabled={!!game.engineError}
              onPressedChange={(value) => {
                seek(length)
                setFocus(value)
              }}
            >
              <Icon path="M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5" /> Focus
            </Toggle>
            <Button
              className={toolButton}
              disabled={!live || !game.canTakeBack}
              onClick={game.takeBack}
            >
              <Icon path="M9 14 4 9l5-5M4 9h11a5 5 0 0 1 0 10h-3" />
              Take back
            </Button>
            <ExitButton action="resign" confirm={settings.confirmResign} onExit={game.resign} />
          </>
        )}
      </AppHeader>
      <PlayBoard
        player={game.player}
        engineDetail={game.thinking ? "Thinking…" : game.strength}
        playerDetail={
          game.canPlay && live
            ? game.check
              ? "In check"
              : "Your move"
            : game.player === "w"
              ? "White"
              : "Black"
        }
        active={game.ready && !game.outcome ? game.turn : undefined}
        readClock={game.clockFor}
        pieces={pieces}
        orientation={orientation}
        label={live ? boardLabel(game) : `Replay. ${replayLabel}.`}
        selected={selected}
        targets={live ? game.targets : []}
        lastMove={last ? [last.from, last.to] : null}
        check={check}
        droppedId={live ? game.droppedId : null}
        arrow={live && !focused ? coach.arrow : null}
        mark={live && !focused ? coach.mark : null}
        canDrag={(piece) => live && game.canPlay && piece.color === game.player}
        onNotesChange={setNotes}
        onSquarePress={(square) => {
          inspection.inspect(square)
          if (live) game.pressSquare(square)
        }}
        onPieceDrop={live ? game.dropPiece : undefined}
      />
      <aside
        aria-label="Game"
        hidden={focused}
        className="play-panel gap-[clamp(12px,2vh,20px)] p-(--inset) [&[hidden]]:hidden"
      >
        <AskPanel
          open={asking && !focused && !game.outcome}
          onClose={() => setAsking(false)}
          position={{
            ...askBoard(DEFAULT_POSITION, game.moves, ply),
            mode: "game",
            notes,
            you: game.player,
            orientation,
            replay: !live,
            thinking: live && game.thinking,
            selected,
            arrow: live ? coach.arrow : null,
            rating: live ? coach.mark?.rating : undefined,
          }}
          mood={coach.mood}
          navigation={{
            previous: ply > 0 ? () => seek(ply - 1) : undefined,
            next: !live ? () => seek(ply + 1) : undefined,
          }}
        />
        {game.outcome ? (
          <ResultPanel game={game} outcome={game.outcome} savedId={savedId} />
        ) : (
          !asking && (
            <>
              <div className="flex items-center justify-between">
                <div>
                  <h1 className="text-2xl font-bold tracking-tight">
                    {live ? "In play" : "Replay"}
                  </h1>
                  <p className="text-[13px] text-ink-faint">
                    {opening ?? "Stockfish"} · {game.control?.label ?? "Untimed"}
                  </p>
                </div>
                <div className="flex">
                  <Toggle
                    pressed={settings.coach}
                    onPressedChange={(coach) => update({ coach })}
                    className={toolButton}
                  >
                    Coach Iris
                  </Toggle>
                  {settings.coach && (
                    <Toggle
                      pressed={settings.coachVoice}
                      onPressedChange={(coachVoice) => update({ coachVoice })}
                      className={toolButton}
                      title="Coach voice"
                      aria-label="Coach voice"
                    >
                      <SpeakerIcon on={settings.coachVoice} />
                    </Toggle>
                  )}
                </div>
              </div>
              {settings.coach && (
                <div className="max-h-[25vh] shrink-0 overflow-auto">
                  {live ? (
                    <CoachPanel
                      mood={coach.mood}
                      tag={coach.tag}
                      line={coach.line}
                      pending={coach.pending}
                      streaming={coach.streaming}
                    />
                  ) : (
                    <CoachPanel
                      mood={remark?.mood ?? "neutral"}
                      tag={remark?.tag ?? null}
                      line={remark?.line ?? "No comment on this move."}
                      pending={false}
                      streaming={false}
                    />
                  )}
                </div>
              )}
              <AskButton onClick={() => setAsking(true)} />
              <MoveHistory sans={sans} ply={ply} seek={seek} />
              <p role="status" className="text-sm text-ink-muted">
                {live
                  ? statusText(game)
                  : `${replayLabel}. ${game.control ? "Clocks are still running." : ""}`}{" "}
                {game.engineError && (
                  <Link to="/settings" className="text-brass">
                    Open settings
                  </Link>
                )}
              </p>
              {live ? (
                <MoveEntry game={game} />
              ) : (
                <Button className={primaryButton} onClick={() => seek(length)}>
                  Return to game
                </Button>
              )}
            </>
          )
        )}
      </aside>
      <PromotionDialog open={game.promotion !== null} color={game.player} onChoose={game.promote} />
    </div>
  )
}

/** Iris's recorded reactions in one voice, or null when she's quiet. */
function useVoice(name: IrisVoice | null): CoachVoice | null {
  const [speaker] = useState(() => new IrisSpeaker())
  return useMemo(
    () =>
      name ? { react: (mood) => speaker.react(name, mood), hush: () => speaker.hush() } : null,
    [name, speaker],
  )
}

/** Plays a sound for each new move and the game's end, and saves the game once it's over. */
function useBoardSoundsAndSaving(game: Game, sounds: boolean): string | null {
  const [savedId, setSavedId] = useState<string | null>(null)
  const heard = useRef(game.initialPly)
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
    if (moves.length < 2 || moves.length <= latest.current.initialPly) return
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
      className="my-auto flex flex-col gap-[clamp(16px,3vh,32px)]"
    >
      <div className="flex flex-col gap-3">
        <h1
          id="result-title"
          className="m-0 text-[clamp(33px,3.2vw,44px)] leading-[1.08] font-[820] tracking-[-0.03em] text-balance [font-stretch:112%]"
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
    <div className="bg-well px-3.5 py-4">
      <dt className="text-[13px] text-ink-faint">{term}</dt>
      <dd className="m-0 mt-1 text-base font-[650] tabular-nums">{value}</dd>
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
  return game.check ? "You’re in check." : "Right-click to mark. Right-drag to draw an arrow."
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

function DownloadIcon() {
  return (
    <svg {...iconProps} aria-hidden="true">
      <path d="M12 4v11" />
      <path d="m7 10 5 5 5-5" />
      <path d="M5 20h14" />
    </svg>
  )
}
