import { type AskUpdate, asksAboutMove } from "@chess/game"
import { AskAnswer } from "@chess/ui"
import { Button } from "@ui-sdk/react/button"
import { Input } from "@ui-sdk/react/input"
import type { Color, Move } from "chess.js"
import { useEffect, useRef, useState } from "react"
import { Icon, toolButton } from "./AppHeader"

type Turn = { question: string; about: string; update: AskUpdate | null; failed: boolean }

/**
 * Ask Iris about the position on the board. Stockfish works out the lines; she only explains
 * them, and each line she mentions is drawn on a small board. The chat is kept per move, so
 * going back to a move shows what was asked there.
 */
export function AskPanel({
  ply,
  fen,
  move,
  label,
  you,
}: {
  ply: number
  /** The position on the board. */
  fen: string
  /** The move that led to it, when there is one. */
  move: Move | null
  /** That move as the move list shows it, like "12. Nxe5". */
  label: string | null
  you: Color | null
}) {
  const [chats, setChats] = useState<Record<number, Turn[]>>({})
  const [text, setText] = useState("")
  const [busy, setBusy] = useState(false)
  const end = useRef<HTMLDivElement>(null)
  const turns = chats[ply] ?? []

  const last = turns.at(-1)
  // biome-ignore lint/correctness/useExhaustiveDependencies: follows the answer as it grows
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" })
  }, [last?.update?.text, turns.length])

  async function ask(question: string) {
    if (busy || !question.trim()) return
    const aboutMove = !!move && asksAboutMove(question)
    const at = ply
    const index = turns.length
    const history = turns.flatMap((turn) =>
      turn.update?.done ? [{ question: turn.question, answer: turn.update.text }] : [],
    )
    const about = aboutMove && label ? `About ${label}` : "About this position"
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
    setBusy(true)
    try {
      const final = await window.api.coach.ask(
        {
          fen: aboutMove && move ? move.before : fen,
          played: aboutMove && move ? move.lan : null,
          you,
          question,
          history,
        },
        (update) => put({ update }),
      )
      put({ update: final })
    } catch {
      put({ failed: true })
    } finally {
      setBusy(false)
    }
  }

  const suggestions = [
    ...(move ? ["Why was this move good or bad?"] : []),
    "What's the best move here, and why?",
    "Is there a checkmate?",
    "What is the threat?",
  ]

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2 [scrollbar-width:thin]">
        {turns.length === 0 ? (
          <div className="flex flex-col gap-2 px-1 py-2">
            <p className="m-0 text-[15px] text-ink-faint">
              Ask about this position. Stockfish works out the moves, and I explain them.
            </p>
            <div className="flex flex-wrap gap-1.5">
              {suggestions.map((suggestion) => (
                <Button
                  key={suggestion}
                  onClick={() => ask(suggestion)}
                  disabled={busy}
                  className="min-h-9 rounded-full border border-line-strong px-3 text-[13px] font-semibold text-ink-soft hover:bg-hover hover:text-ink disabled:opacity-40"
                >
                  {suggestion}
                </Button>
              ))}
            </div>
          </div>
        ) : (
          <ol className="m-0 flex list-none flex-col gap-4 p-0 py-2">
            {turns.map((turn, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: turns are only ever appended
              <li key={i} className="flex flex-col gap-2">
                <p className="m-0 self-end rounded-xl bg-hover px-3 py-2 text-[15px]">
                  {turn.question}
                </p>
                <span className="px-1 text-[12px] text-ink-dim">{turn.about}</span>
                {turn.failed ? (
                  <p role="alert" className="m-0 px-1 text-[15px] text-danger">
                    Stockfish couldn't look at that. Try again in a moment.
                  </p>
                ) : !turn.update ? (
                  <p className="m-0 px-1 text-[15px] text-ink-faint">Stockfish is thinking…</p>
                ) : (
                  <div className="px-1">
                    {turn.update.text ? (
                      <AskAnswer
                        text={turn.update.text}
                        lines={turn.update.lines}
                        streaming={!turn.update.done}
                        orientation={you ?? "w"}
                      />
                    ) : (
                      <p className="m-0 text-[15px] text-ink-faint">Iris is reading the lines…</p>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ol>
        )}
        <div ref={end} />
      </div>
      <form
        className="shrink-0 p-2"
        onSubmit={(event) => {
          event.preventDefault()
          ask(text)
        }}
      >
        <div className="flex h-11 items-center gap-2 rounded-xl border border-line-strong bg-ground pr-1 pl-3 focus-within:border-brass">
          <Input
            aria-label="Ask Iris about this position"
            placeholder="Ask about this position…"
            value={text}
            onValueChange={setText}
            maxLength={500}
            autoComplete="off"
            className="min-w-0 flex-1 text-sm text-ink outline-none placeholder:text-ink-dim"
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
    </div>
  )
}
