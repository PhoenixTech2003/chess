import type { CoachTag, IrisMood } from "@chess/game"
import { Streamdown } from "streamdown"
import { Iris } from "./Iris"

export type { CoachTag }

export type CoachPanelProps = {
  mood: IrisMood
  tag: CoachTag | null
  line: string | null
  /** Waiting for her first word. */
  pending: boolean
  /** Her line is still arriving, word by word. */
  streaming: boolean
}

// Her lines are Markdown so she can lean on a word, but nothing beyond emphasis is rendered.
const ALLOWED = ["p", "em", "strong"] as const

const TONE_CLASS: Record<CoachTag["tone"], string> = {
  good: "text-[#9ed3b4]",
  muted: "text-ink-faint",
  warn: "text-[#e3bc66]",
  bad: "text-[#f0a097]",
}

export function CoachPanel({ mood, tag, line, pending, streaming }: CoachPanelProps) {
  return (
    <section
      aria-label="Iris, your coach"
      className="flex shrink-0 items-start gap-3.5 rounded-xl border border-line bg-well p-3"
    >
      <Iris mood={mood} size={88} className="shrink-0" />
      <div className="flex min-w-0 flex-1 flex-col gap-1 pt-1">
        <span className="flex items-baseline gap-2">
          <span className="text-[15px] font-bold">Iris</span>
          {tag && (
            <span className={`text-[13px] font-semibold ${TONE_CLASS[tag.tone]}`}>{tag.text}</span>
          )}
        </span>
        <div
          role="status"
          className="min-h-[3lh] text-[15px] leading-[1.45] text-ink [&_p]:m-0 [&_strong]:font-bold"
        >
          {pending ? (
            <span className="text-ink-faint">…</span>
          ) : (
            <Streamdown
              mode={streaming ? "streaming" : "static"}
              isAnimating={streaming}
              animated
              allowedElements={ALLOWED}
              unwrapDisallowed
              skipHtml
              controls={false}
            >
              {line ?? "I’m watching. Make it interesting."}
            </Streamdown>
          )}
        </div>
      </div>
    </section>
  )
}
