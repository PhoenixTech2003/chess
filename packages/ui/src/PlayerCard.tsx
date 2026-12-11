import {
  type Advantage,
  CAPTURED_GLYPHS,
  describeCaptured,
  describeClock,
  formatClock,
  groupCaptured,
} from "@chess/game"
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
  /** The points this side is ahead, shown beside the name, and the pieces it has captured. */
  advantage?: Advantage
  /** A bare nameplate beside the board: no card, and only the clock lights up on this side's turn. */
  plate?: boolean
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
  const captured = advantage ? groupCaptured(advantage.captured) : []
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
            {advantage && advantage.points > 0 && (
              <span className="rounded-full bg-sunk/60 px-2 py-0.5 text-xs font-bold tabular-nums">
                +{advantage.points} {advantage.points === 1 ? "point" : "points"}
              </span>
            )}
          </span>
          <span
            className={`flex min-w-0 items-center gap-2 text-sm ${lit ? "text-on-brass-muted" : "text-ink-faint"}`}
          >
            <span className="truncate">{detail}</span>
            {captured.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="sr-only">{describeCaptured(captured)}</span>
                <span aria-hidden="true" className="flex shrink-0 items-center gap-1.5">
                  {captured.map(([type, n]) => (
                    <span key={type} className="flex items-baseline">
                      <span className="font-pieces text-[17px] leading-none">
                        {CAPTURED_GLYPHS[type]}
                      </span>
                      {n > 1 && <span className="text-xs font-semibold tabular-nums">{n}</span>}
                    </span>
                  ))}
                </span>
              </>
            )}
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
