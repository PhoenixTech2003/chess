import {
  type AskDiagram,
  type AskLine,
  type AskPart,
  applyTrackedMove,
  describeBoardNotes,
  moveWords,
  playLine,
  scoreWords,
  trackPieces,
} from "@chess/game"
import { Chess, type Color, type Square } from "chess.js"
import { useMemo, useState } from "react"
import { Streamdown } from "streamdown"
import { BoardDialog, BoardSteps } from "./BoardDialog"
import { Board } from "./board/Board"

export type AskAnswerProps = {
  parts: readonly AskPart[]
  /** The answer is still arriving. */
  streaming: boolean
  orientation: Color
}

// Answers are short Markdown: paragraphs, emphasis and lists, nothing else.
const ALLOWED = ["p", "em", "strong", "ul", "ol", "li"] as const

export function AskAnswer({ parts, streaming, orientation }: AskAnswerProps) {
  return (
    <div className="flex flex-col gap-2 text-[15px] leading-[1.45] text-ink [&_li]:ml-4 [&_ol]:m-0 [&_ol]:list-decimal [&_p]:m-0 [&_strong]:font-bold [&_ul]:m-0 [&_ul]:list-disc">
      {parts.map((part, i) =>
        "line" in part ? (
          <LineBoard key={`line-${part.line.label}`} {...part} orientation={orientation} />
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
export function LineBoard({
  line,
  step: initialStep,
  notes,
  orientation,
}: AskDiagram & { orientation: Color }) {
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
  const [step, setStep] = useState(initialStep)
  const marks = step === initialStep ? notes : []
  const last = moves[step - 1]
  const next = moves[step]
  const check = useMemo(() => {
    if (!last || !/[+#]$/.test(last.san)) return null
    const king = positions[step]?.find((piece) => piece.type === "k" && piece.color !== last.color)
    return (king?.square ?? null) as Square | null
  }, [last, positions, step])

  const title = `${KIND_TITLE[line.kind]} [${line.label}]`
  const moveDescription = last
    ? moveWords(last)
    : next
      ? `Next: ${moveWords(next)}`
      : "No moves in this line."
  const description = (
    <>
      {moveDescription}
      {marks.length > 0 && <span className="sr-only">. {describeBoardNotes(marks)}</span>}
    </>
  )
  const navigation = { at: step, total: moves.length, go: setStep }
  const board = (
    <Board
      pieces={positions[step] ?? []}
      orientation={orientation}
      label={`Line ${line.label}, after ${step} of ${moves.length} moves`}
      showCoordinates
      lastMove={last ? [last.from, last.to] : null}
      notes={marks}
      arrow={
        next && !marks.some((mark) => mark.from !== mark.to)
          ? { from: next.from, to: next.to }
          : null
      }
      check={check}
    />
  )
  return (
    <figure className="m-0 flex flex-col gap-2 rounded-xl border border-line bg-ground p-2">
      <figcaption className="flex items-center gap-2 pl-1 text-[13px]">
        <span className="font-bold">{title}</span>
        <span className="ml-auto text-right text-ink-faint first-letter:uppercase">
          {scoreWords(line.score)}
        </span>
        <BoardDialog title={title} description={description} navigation={navigation}>
          {board}
        </BoardDialog>
      </figcaption>
      <div inert className="overflow-hidden rounded-lg">
        {board}
      </div>
      {/* Anchor the absolute sr-only notes here so they can't extend the page beyond the chat. */}
      <p
        aria-live="polite"
        className="relative m-0 min-h-[2lh] px-1 text-[13px] leading-snug text-ink-soft"
      >
        {description}
      </p>
      <BoardSteps navigation={navigation} inlineTitle={title} />
    </figure>
  )
}
