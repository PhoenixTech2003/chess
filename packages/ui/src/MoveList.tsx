import {
  ScrollArea,
  ScrollAreaContent,
  ScrollAreaScrollbar,
  ScrollAreaThumb,
  ScrollAreaViewport,
} from "@ui-sdk/react/scroll-area"
import { useEffect, useRef } from "react"

export type MoveListProps = { sans: readonly string[]; className?: string }

export function MoveList({ sans, className }: MoveListProps) {
  const viewport = useRef<HTMLDivElement>(null)
  const rows = []
  for (let i = 0; i < sans.length; i += 2)
    rows.push({ n: i / 2 + 1, white: sans[i], black: sans[i + 1] })
  const latest = sans.length - 1

  useEffect(() => {
    const el = viewport.current
    if (el && sans.length) el.scrollTop = el.scrollHeight
  }, [sans.length])

  return (
    <ScrollArea className={`relative min-h-0 ${className ?? ""}`}>
      <ScrollAreaViewport ref={viewport} role="region" aria-label="Moves" className="h-full w-full">
        <ScrollAreaContent>
          {rows.length === 0 ? (
            <p className="px-[18px] pb-3 text-[15px] text-ink-faint">No moves yet.</p>
          ) : (
            <ol className="m-0 list-none px-2 pb-3 text-base tabular-nums">
              {rows.map((row) => (
                <li
                  key={row.n}
                  className="grid min-h-[34px] grid-cols-[40px_minmax(0,1fr)_minmax(0,1fr)] items-center gap-1 rounded-md px-2.5 data-current:bg-hover"
                  data-current={
                    latest === (row.n - 1) * 2 || latest === (row.n - 1) * 2 + 1 ? "" : undefined
                  }
                >
                  <span className="text-ink-dim">{row.n}.</span>
                  <span
                    className={`font-semibold ${latest === (row.n - 1) * 2 ? "text-brass" : ""}`}
                  >
                    {row.white}
                  </span>
                  <span
                    className={`font-semibold ${latest === (row.n - 1) * 2 + 1 ? "text-brass" : ""}`}
                  >
                    {row.black ?? ""}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </ScrollAreaContent>
      </ScrollAreaViewport>
      <ScrollAreaScrollbar
        orientation="vertical"
        className="absolute top-1 right-1 bottom-1 flex w-1.5"
      >
        <ScrollAreaThumb className="w-full rounded-full bg-line-strong" />
      </ScrollAreaScrollbar>
    </ScrollArea>
  )
}
