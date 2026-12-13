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
  engine: boolean
  heraldry?: boolean
  detail: string
  color: Color
  /** Reads the milliseconds left, or null when the game is untimed. The clock redraws itself while
   * it runs, so the rest of the game screen doesn't re-render ten times a second. */
  readClock: (() => number) | null
  active: boolean
  /** The points this side is ahead, shown beside the name, and the pieces it has captured. */
  advantage?: Advantage
}

export function PlayerCard({
  engine,
  heraldry,
  detail,
  color,
  readClock,
  active,
  advantage,
}: PlayerCardProps) {
  const captured = advantage ? groupCaptured(advantage.captured) : []
  const name = engine ? "Stockfish" : "You"
  return (
    <section aria-label={name} className="flex h-(--plate) items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        <span className="relative">
          {heraldry ? <Shield color={color} /> : <Avatar engine={engine} />}
          <span
            aria-hidden="true"
            data-color={color}
            className="absolute -right-0.5 -bottom-0.5 size-3.5 rounded-full border-2 border-ground bg-white data-[color=b]:border-ink-faint data-[color=b]:bg-sunk"
          />
        </span>
        <div className="flex min-w-0 flex-col leading-tight gap-0.5">
          <span className="flex min-w-0 items-center gap-2.5">
            <span className="text-[17px] font-bold">{name}</span>
            {advantage && advantage.points > 0 && (
              <span className="rounded-full bg-sunk/60 px-2 py-0.5 text-xs font-bold tabular-nums">
                +{advantage.points} {advantage.points === 1 ? "point" : "points"}
              </span>
            )}
          </span>
          <span className="flex min-w-0 items-center gap-2 text-[13px] text-ink-faint">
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
      {readClock && <Clock name={name} read={readClock} active={active} />}
    </section>
  )
}

function Clock({ name, read, active }: { name: string; read: () => number; active: boolean }) {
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
      className={`inline-flex items-center justify-center gap-2 rounded-[10px] px-4 h-(--plate) text-[clamp(21px,2.9vh,28px)] font-bold tabular-nums ${hurry ? "bg-danger text-on-brass" : active ? "bg-brass text-on-brass" : "bg-panel text-ink-soft"}`}
    >
      <svg
        aria-hidden="true"
        width="19"
        height="19"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      >
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </svg>
      {formatClock(ms)}
    </motion.span>
  )
}

function Shield({ color }: { color: Color }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" className="size-(--plate) drop-shadow-lg">
      <path
        d="M5 7L24 2l19 5v15q0 14-19 24Q5 36 5 22z"
        fill={color === "w" ? "#213954" : "#68252a"}
        stroke="#d5ac68"
        strokeWidth="2"
      />
      <path
        d="M9 10l15-4 15 4v12q0 11-15 20Q9 33 9 22z"
        fill="none"
        stroke="#edc47f"
        strokeOpacity=".65"
      />
      <path
        fill="#efd59b"
        d={
          color === "w"
            ? "M24 10q-8 8-1 13-8-10-10-2-1 5 5 5-3-5 4-1v2h-4v3h4l2 6 2-6h4v-3h-4v-2q7-4 4 1 6 0 5-5-2-8-10 2 7-5-1-13"
            : "M14 16l6 5 4-10 4 10 6-5-3 12H17zm3 14h14v2H17z"
        }
      />
    </svg>
  )
}

function Avatar({ engine }: { engine: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" className="size-(--plate) rounded-xl">
      {engine ? (
        <>
          <path fill="#849cbf" d="M0 0h48v48H0z" />
          <path fill="#41597d" d="m12 41 31-22 9 10v22H20Z" />
          <path stroke="#1a2130" strokeWidth="2" d="M24 14V8" />
          <circle cx="24" cy="7" r="3" fill="#ffdda7" />
          <rect x="4" y="22" width="40" height="11" rx="4" fill="#34405a" />
          <rect x="8" y="13" width="32" height="27" rx="10" fill="#e8ebf1" />
          <rect x="11" y="18" width="26" height="17" rx="7" fill="#141a24" />
          <path d="M18 25v4m12-4v4" stroke="#e3bc66" strokeWidth="3.5" strokeLinecap="round" />
        </>
      ) : (
        <>
          <path fill="#fcbd88" d="M0 0h48v48H0z" />
          <path fill="#e38c6c" d="M3 49q6-13 22-12l17-20 9 9v24Z" />
          <path d="M10 49q0-15 14-15t14 15" fill="#f6efdf" />
          <rect x="5" y="21" width="38" height="12" rx="5" fill="#44516a" />
          <circle cx="24" cy="24" r="17" fill="#fff5e4" />
          <rect x="11" y="15" width="26" height="20" rx="9" fill="#222b3d" />
          <path
            d="M17 22q1-3 5-3"
            stroke="#fffbf1"
            strokeWidth="2.5"
            strokeLinecap="round"
            fill="none"
          />
          <path d="M26 32q8-1 8-7-4 4-8 7" fill="#e3bc66" />
          <path d="M18 45h12" stroke="#677c99" strokeWidth="3" />
        </>
      )}
    </svg>
  )
}
