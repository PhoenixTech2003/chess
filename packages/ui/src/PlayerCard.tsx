import { type Advantage, describeClock, formatClock } from "@chess/game"
import type { Color } from "chess.js"
import { motion } from "motion/react"
import { useEffect, useState } from "react"

export type PlayerCardProps = {
  name: string
  detail: string
  color: Color
  /** Reads the milliseconds left, or null when the game is untimed. The clock redraws itself while
   * it runs, so the rest of the game screen doesn't re-render ten times a second. */
  readClock: (() => number) | null
  active: boolean
  /** What this side is up in material, shown beside the name. */
  advantage?: Advantage
  /** A bare nameplate beside the board: no card, and only the clock lights up on this side's turn. */
  plate?: boolean
}

const GLYPHS = {
  q: "\u265B\uFE0E",
  r: "\u265C\uFE0E",
  b: "\u265D\uFE0E",
  n: "\u265E\uFE0E",
  p: "\u265F\uFE0E",
}
const NAMES = { q: "queen", r: "rook", b: "bishop", n: "knight", p: "pawn" }

function describeAdvantage(advantage: Advantage): string {
  const counts = new Map<string, number>()
  for (const piece of advantage.pieces) counts.set(piece, (counts.get(piece) ?? 0) + 1)
  const pieces = [...counts].map(
    ([type, n]) => `${n} ${NAMES[type as keyof typeof NAMES]}${n === 1 ? "" : "s"}`,
  )
  const points = advantage.points ? `, ahead by ${advantage.points}` : ""
  return `Up ${pieces.join(", ")}${points}`
}

export function PlayerCard({
  name,
  detail,
  color,
  readClock,
  active,
  advantage,
  plate = false,
}: PlayerCardProps) {
  const opponent = color === "w" ? "b" : "w"
  const lit = active && !plate
  return (
    <section
      aria-label={name}
      data-active={lit ? "" : undefined}
      className={`flex shrink-0 items-center justify-between gap-4 ${plate ? "" : "rounded-xl bg-panel px-[18px] py-4"} text-ink transition-colors duration-200 data-active:bg-brass data-active:text-on-brass motion-reduce:transition-none`}
    >
      <div className="flex min-w-0 items-center gap-3.5">
        <span
          aria-hidden="true"
          data-slot="chessboard-piece"
          data-color={color}
          className="flex size-12 items-center justify-center rounded-xl bg-[#c9d0db] text-[32px]! data-[color=w]:bg-[#f8f6f1]"
        >
          {"♚︎"}
        </span>
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="flex min-w-0 items-center gap-2.5">
            <span className="text-[17px] font-bold">{name}</span>
            {advantage && advantage.pieces.length > 0 && (
              <span className="flex min-w-0 items-center gap-1.5">
                <span className="sr-only">{describeAdvantage(advantage)}</span>
                {/* Black pieces are near-black and white ones near-white, so each side's sit on a
                    backing they stand out against, on the navy card and the brass one alike. */}
                <span
                  aria-hidden="true"
                  data-color={opponent}
                  className="flex -space-x-0.5 truncate rounded-md bg-[#c9d0db] px-1 data-[color=w]:bg-sunk"
                >
                  {advantage.pieces.map((type, index) => (
                    <span
                      // biome-ignore lint/suspicious/noArrayIndexKey: repeated pieces are identical and never reorder
                      key={`${type}-${index}`}
                      data-slot="chessboard-piece"
                      data-color={opponent}
                      className="text-[17px]! [text-shadow:none]!"
                    >
                      {GLYPHS[type]}
                    </span>
                  ))}
                </span>
                {advantage.points > 0 && (
                  <span aria-hidden="true" className="text-sm font-bold tabular-nums">
                    +{advantage.points}
                  </span>
                )}
              </span>
            )}
          </span>
          <span className={`text-sm ${lit ? "text-on-brass-muted" : "text-ink-faint"}`}>
            {detail}
          </span>
        </div>
      </div>
      {readClock && <Clock name={name} read={readClock} active={active} plate={plate} />}
    </section>
  )
}

function Clock({
  name,
  read,
  active,
  plate,
}: {
  name: string
  read: () => number
  active: boolean
  plate: boolean
}) {
  const [, redraw] = useState(0)
  useEffect(() => {
    if (!active) return
    const id = setInterval(() => redraw((n) => n + 1), 100)
    return () => clearInterval(id)
  }, [active])
  const ms = Math.max(0, read())
  const hurry = ms < 10_000 && active
  return (
    <motion.span
      role="timer"
      aria-label={`${name}’s clock: ${describeClock(ms)}`}
      animate={hurry ? { scale: [1, 1.06, 1] } : { scale: 1 }}
      transition={{ duration: 0.6, repeat: hurry ? Infinity : 0 }}
      className={
        plate
          ? `rounded-[10px] px-3.5 py-0.5 text-[28px] font-[750] tabular-nums ${active ? "bg-brass text-on-brass" : "text-ink-faint"}`
          : `text-[34px] font-bold tabular-nums [font-stretch:125%] ${active ? "" : "text-ink-dim"}`
      }
    >
      {formatClock(ms)}
    </motion.span>
  )
}
