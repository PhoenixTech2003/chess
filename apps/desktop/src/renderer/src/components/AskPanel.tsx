import {
  type AskPosition,
  type AskUpdate,
  askTranscript,
  type IrisMood,
  moveToImprove,
  recentMoves,
  selectedPiece,
  type TrackedPiece,
  trackPieces,
} from "@chess/game"
import {
  AskAnswer,
  Board,
  BoardDialog,
  type BoardNavigation,
  type BoardProps,
  Iris,
} from "@chess/ui"
import { Button } from "@ui-sdk/react/button"
import { Input } from "@ui-sdk/react/input"
import { Chess, type Square } from "chess.js"
import { useEffect, useMemo, useRef, useState } from "react"
import { Icon, toolButton } from "./AppHeader"

type Turn = { question: string; about: string; update: AskUpdate | null; failed: boolean }

export function AskButton({ onClick }: { onClick: () => void }) {
  return (
    <Button
      onClick={onClick}
      className="inline-flex min-h-11 w-full shrink-0 items-center justify-center gap-2 rounded-[10px] border border-line-strong px-3 text-[15px] font-semibold text-ink-soft hover:bg-hover hover:text-ink"
    >
      <Icon path="M4 5h16v11H10l-5 4v-4H4z" />
      Ask Iris about this position
    </Button>
  )
}

export function usePieceInspection(pieces: readonly TrackedPiece[]) {
  const [selection, setSelection] = useState<{
    pieces: readonly TrackedPiece[]
    square: Square
  } | null>(null)
  const selected = selection?.pieces === pieces ? selection.square : null
  if (selection && selection.pieces !== pieces) setSelection(null)
  function inspect(square: Square) {
    setSelection(
      selected !== square && pieces.some((piece) => piece.square === square)
        ? { pieces, square }
        : null,
    )
  }
  return { selected, inspect }
}

const activities = {
  review: "Review",
  retry: "Find a better move",
  game: "In play",
  puzzle: "Puzzle",
}
const backTo = { review: "review", retry: "review", game: "game", puzzle: "puzzle" }

export function AskPanel({
  open,
  onClose,
  position,
  mood,
  navigation,
}: {
  open: boolean
  onClose: () => void
  position: AskPosition
  mood: IrisMood
  navigation: BoardNavigation
}) {
  const { fen, mode, selected, exercise, orientation = "w" } = position
  const at = `${mode}:${fen}:${position.recent?.moves.join(" ")}`
  const [chats, setChats] = useState<Record<string, Turn[]>>({})
  const board = useMemo(() => new Chess(fen), [fen])
  const pieces = useMemo(() => trackPieces(board), [board])
  const piece = useMemo(() => selectedPiece({ fen, selected }), [fen, selected])
  const { recent } = position
  const moves = useMemo(() => recentMoves({ mode, fen, recent }), [mode, fen, recent])
  const move = moves.at(-1)
  const rated = moveToImprove(position, moves)
  const label = move
    ? `${move.before.split(" ")[5]}${move.color === "w" ? "." : "..."} ${move.san}`
    : null
  const activity = position.replay
    ? "Replay"
    : exercise?.status === "solved"
      ? "Solved"
      : exercise?.status === "finished"
        ? "Finished"
        : activities[mode]
  const about = [activity, label && `after ${label}`, piece?.name].filter(Boolean).join(" · ")
  const [text, setText] = useState("")
  const input = useRef<HTMLInputElement>(null)
  const chat = useRef<HTMLDivElement>(null)
  const turns = chats[at] ?? []

  useEffect(() => {
    // preventScroll: focusing would otherwise scroll the review page to bring the input in.
    if (open) input.current?.focus({ preventScroll: true })
  }, [open])

  const last = turns.at(-1)
  const busy = !!last && !last.failed && !last.update?.done
  // biome-ignore lint/correctness/useExhaustiveDependencies: follows the answer as it grows
  useEffect(() => {
    // Only the chat scrolls: scrollIntoView would also drag the page behind it.
    const list = chat.current
    if (open && turns.length && list) list.scrollTop = list.scrollHeight
  }, [last?.update?.parts, turns.length, at, open])

  async function ask(question: string) {
    if (busy || !question.trim()) return
    const index = turns.length
    const history = turns.flatMap((turn) =>
      turn.about === about && turn.update?.done
        ? [{ question: turn.question, answer: askTranscript(turn.update.parts) }]
        : [],
    )
    const put = (patch: Partial<Turn>) =>
      setChats((all) => {
        const list = [...(all[at] ?? [])]
        const turn = list[index]
        if (turn) list[index] = { ...turn, ...patch }
        return { ...all, [at]: list }
      })
    setChats((all) => ({
      ...all,
      [at]: [...(all[at] ?? []), { question, about, update: null, failed: false }],
    }))
    setText("")
    try {
      const final = await window.api.coach.ask(
        {
          ...position,
          question,
          history: history.slice(-2),
        },
        (update) => put({ update }),
      )
      put({ update: final })
    } catch {
      put({ failed: true })
    }
  }

  const suggestions = [
    ...(piece ? ["What can this piece do?"] : []),
    ...(exercise?.attempt ? ["Why was my last try wrong?"] : []),
    ...(exercise?.expected ? ["Can I have a hint?"] : []),
    ...(rated
      ? [
          `Why was ${rated.san} ${position.rating === "pointless" ? "pointless" : `a ${position.rating}`}?`,
        ]
      : mode === "retry" && exercise?.original
        ? ["Why was my original move bad?"]
        : move
          ? [`Why was ${label} good or bad?`]
          : []),
    rated
      ? `What was the best move instead of ${rated.san}, and why?`
      : "What's the best move here, and why?",
    "Is there a checkmate?",
    "What is the threat?",
  ]

  const status = board.isCheckmate()
    ? "Checkmate"
    : board.isStalemate()
      ? "Stalemate"
      : `${board.turn() === "w" ? "White" : "Black"} to move`
  const preview: BoardProps = {
    pieces,
    orientation,
    label: "Current position",
    lastMove: move ? [move.from, move.to] : null,
    selected,
    arrow: position.arrow,
    notes: position.notes,
    targets: piece?.moves.map((move) => move.to),
    check: board.inCheck()
      ? pieces.find((p) => p.type === "k" && p.color === board.turn())?.square
      : null,
  }
  return (
    <section
      aria-label="Ask Iris"
      hidden={!open}
      className="min-h-0 flex-1 flex-col gap-3 [&:not([hidden])]:flex"
      onKeyDown={(event) => {
        if (event.key === "Escape" && !(event.target as Element).closest('[role="dialog"]')) {
          event.preventDefault()
          onClose()
        }
      }}
    >
      <div className="flex shrink-0 items-center gap-1">
        <Button aria-label={`Back to the ${backTo[mode]}`} className={toolButton} onClick={onClose}>
          <Icon path="m15 18-6-6 6-6" />
        </Button>
        <Iris mood={busy ? "thinking" : mood} size={44} className="shrink-0" />
        <h2 className="m-0 ml-1 flex-1 text-[17px] font-bold">Ask Iris</h2>
        {navigation.total > 0 && (
          <>
            <Button
              aria-label="Previous position"
              className={toolButton}
              disabled={navigation.at === 0}
              onClick={() => navigation.go(navigation.at - 1)}
            >
              <Icon path="m15 18-6-6 6-6" />
            </Button>
            <Button
              aria-label="Next position"
              className={toolButton}
              disabled={navigation.at === navigation.total}
              onClick={() => navigation.go(navigation.at + 1)}
            >
              <Icon path="m9 18 6-6-6-6" />
            </Button>
          </>
        )}
      </div>
      {open && (
        <div className="flex shrink-0 items-center gap-3 rounded-xl border border-line bg-well p-2">
          <div inert className="w-[clamp(80px,14vh,120px)] shrink-0 overflow-hidden rounded-md">
            <Board {...preview} showCoordinates={false} />
          </div>
          <div
            aria-live="polite"
            className="flex min-w-0 flex-1 flex-col gap-1 text-sm text-ink-soft"
          >
            <strong className="text-ink">{activity}</strong>
            <span>{status}</span>
            {label && <span>After {label}</span>}
            {piece && <span className="font-semibold text-brass">{piece.name}</span>}
          </div>
          <BoardDialog
            title="Current position"
            description={`${about} · ${status}`}
            navigation={navigation}
          >
            <Board {...preview} />
          </BoardDialog>
        </div>
      )}
      <div ref={chat} className="-mx-2 min-h-0 flex-1 overflow-y-auto px-2 [scrollbar-width:thin]">
        {turns.length === 0 ? (
          <div className="flex flex-col gap-4 pt-2">
            <p className="m-0 text-[15px] leading-[1.45] text-ink-soft">
              Select a piece on the board to ask about it, or ask me about the whole position.
            </p>
            <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
              {suggestions.map((suggestion) => (
                <li key={suggestion}>
                  <Button
                    onClick={() => ask(suggestion)}
                    disabled={busy}
                    className="flex min-h-11 w-full items-center rounded-xl border border-line px-4 text-left text-[15px] font-semibold text-ink-soft hover:border-line-strong hover:bg-hover hover:text-ink disabled:opacity-40"
                  >
                    {suggestion}
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <ol key={at} className="m-0 flex list-none flex-col gap-5 p-0 pb-1">
            {turns.map((turn, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: turns are only ever appended
              <li key={i} className="flex flex-col gap-2">
                <p className="m-0 max-w-[85%] self-end rounded-2xl rounded-br-md bg-hover px-3.5 py-2 text-[15px]">
                  {turn.question}
                </p>
                <span className="text-[12px] text-ink-dim">{turn.about}</span>
                {turn.failed ? (
                  <p role="alert" className="m-0 text-[15px] text-danger">
                    Sorry, I lost my train of thought. Ask me again?
                  </p>
                ) : turn.update?.parts.length ? (
                  <AskAnswer
                    parts={turn.update.parts}
                    streaming={!turn.update.done}
                    orientation={orientation}
                  />
                ) : (
                  <p className="m-0 text-[15px] text-ink-faint">
                    {turn.update ? "Hmm, let me explain…" : "Let me look at this…"}
                  </p>
                )}
              </li>
            ))}
          </ol>
        )}
      </div>
      <form
        className="shrink-0"
        onSubmit={(event) => {
          event.preventDefault()
          ask(text)
        }}
      >
        <div className="flex h-12 items-center gap-2 rounded-xl border border-line-strong bg-well pr-1 pl-4 focus-within:border-brass">
          <Input
            ref={input}
            aria-label="Ask Iris about this position"
            placeholder={busy ? "Iris is answering…" : "Ask about this position…"}
            value={text}
            onValueChange={setText}
            maxLength={500}
            autoComplete="off"
            className="min-w-0 flex-1 text-[15px] text-ink outline-none placeholder:text-ink-dim"
          />
          <Button
            type="submit"
            aria-label="Ask"
            disabled={busy || !text.trim()}
            className={toolButton}
          >
            <Icon path="M20 5v10H4l5-5m-5 5 5 5" />
          </Button>
        </div>
      </form>
    </section>
  )
}
