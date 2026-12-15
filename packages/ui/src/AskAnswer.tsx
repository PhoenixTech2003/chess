import {
  type AskLine,
  applyTrackedMove,
  moveWords,
  playLine,
  scoreWords,
  trackPieces,
} from "@chess/game"
import { Button } from "@ui-sdk/react/button"
import { Chess, type Color, type Square } from "chess.js"
import { useMemo, useState } from "react"
import { Streamdown } from "streamdown"
import { Board } from "./board/Board"

export type AskAnswerProps = {
  text: string
  lines: readonly AskLine[]
  /** The answer is still arriving. */
  streaming: boolean
  orientation: Color
}

// Answers are short Markdown: paragraphs, emphasis and lists, nothing else.
const ALLOWED = ["p", "em", "strong", "ul", "ol", "li"] as const

/**
 * The coach's answer: its words, with a board wherever it names a line like [A]. The boards are
 * built from Stockfish's moves, never from the words, so they only ever show real lines.
 */
export function AskAnswer({ text, lines, streaming, orientation }: AskAnswerProps) {
  const parts = useMemo(() => {
    const byLabel = new Map(lines.map((line) => [line.label, line]))
    const shown = new Set<string>()
    const out: ({ text: string } | { line: AskLine })[] = []
    text.split(/\[([A-Z])\]/).forEach((piece, i) => {
      if (i % 2 === 0) {
        if (piece.trim()) out.push({ text: piece })
        return
      }
      const line = byLabel.get(piece)
      if (line && !shown.has(piece)) {
        shown.add(piece)
        out.push({ line })
      }
    })
    return out
  }, [text, lines])

  return (
    <div className="flex flex-col gap-2 text-[15px] leading-[1.45] text-ink [&_li]:ml-4 [&_ol]:m-0 [&_ol]:list-decimal [&_p]:m-0 [&_strong]:font-bold [&_ul]:m-0 [&_ul]:list-disc">
      {parts.map((part, i) =>
        "line" in part ? (
          <LineBoard key={`line-${part.line.label}`} line={part.line} orientation={orientation} />
        ) : (
          <Streamdown
            // biome-ignore lint/suspicious/noArrayIndexKey: the parts only ever grow at the end
            key={i}
            mode={streaming && i === parts.length - 1 ? "streaming" : "static"}
            isAnimating={streaming && i === parts.length - 1}
            allowedElements={ALLOWED}
            unwrapDisallowed
            skipHtml
            controls={false}
          >
            {part.text}
          </Streamdown>
        ),
      )}
    </div>
  )
}

const KIND_TITLE: Record<AskLine["kind"], string> = {
  best: "Line",
  solution: "The solution",
  played: "The move played",
  asked: "Your idea",
  threat: "The threat",
}

/** A line on a small board, stepped through a move at a time. */
export function LineBoard({ line, orientation }: { line: AskLine; orientation: Color }) {
  const moves = useMemo(() => playLine(line.fen, line.uci), [line])
  const positions = useMemo(() => {
    let pieces = trackPieces(new Chess(line.fen))
    const list = [pieces]
    for (const move of moves) {
      pieces = applyTrackedMove(pieces, move)
      list.push(pieces)
    }
    return list
  }, [line.fen, moves])
  const [step, setStep] = useState(0)
  const last = moves[step - 1]
  const next = moves[step]
  const check = useMemo(() => {
    if (!last || !/[+#]$/.test(last.san)) return null
    const king = positions[step]?.find((piece) => piece.type === "k" && piece.color !== last.color)
    return (king?.square ?? null) as Square | null
  }, [last, positions, step])

  return (
    <figure className="m-0 flex flex-col gap-2 rounded-xl border border-line bg-ground p-2">
      <figcaption className="flex items-baseline justify-between gap-2 px-1 text-[13px]">
        <span className="font-bold">
          {KIND_TITLE[line.kind]} [{line.label}]
        </span>
        <span className="text-ink-faint first-letter:uppercase">{scoreWords(line.score)}</span>
      </figcaption>
      <div inert className="overflow-hidden rounded-lg">
        <Board
          pieces={positions[step] ?? []}
          orientation={orientation}
          label={`Line ${line.label}, after ${step} of ${moves.length} moves`}
          showCoordinates
          lastMove={last ? [last.from, last.to] : null}
          arrow={next ? { from: next.from, to: next.to } : null}
          check={check}
        />
      </div>
      <p aria-live="polite" className="m-0 min-h-[2lh] px-1 text-[13px] leading-snug text-ink-soft">
        {last ? moveWords(last) : next ? `Next: ${moveWords(next)}` : "No moves in this line."}
      </p>
      <div className="flex items-center gap-1">
        <Button
          aria-label="First move"
          onClick={() => setStep(0)}
          disabled={step === 0}
          className={STEP_BUTTON}
        >
          ⏮
        </Button>
        <Button
          aria-label="Previous move"
          onClick={() => setStep(step - 1)}
          disabled={step === 0}
          className={STEP_BUTTON}
        >
          ◀
        </Button>
        <span className="flex-1 text-center text-[13px] tabular-nums text-ink-faint">
          {step} / {moves.length}
        </span>
        <Button
          aria-label="Next move"
          onClick={() => setStep(step + 1)}
          disabled={step >= moves.length}
          className={STEP_BUTTON}
        >
          ▶
        </Button>
        <Button
          aria-label="Last move"
          onClick={() => setStep(moves.length)}
          disabled={step >= moves.length}
          className={STEP_BUTTON}
        >
          ⏭
        </Button>
      </div>
    </figure>
  )
}

const STEP_BUTTON =
  "inline-flex min-h-9 min-w-9 items-center justify-center rounded-lg text-[13px] text-ink-soft hover:bg-hover hover:text-ink disabled:opacity-40"
