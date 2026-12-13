import { Button } from "@ui-sdk/react/button"
import {
  ScrollArea,
  ScrollAreaContent,
  ScrollAreaScrollbar,
  ScrollAreaThumb,
  ScrollAreaViewport,
} from "@ui-sdk/react/scroll-area"
import { useEffect, useRef } from "react"

export type MoveListProps = { sans: readonly string[]; ply: number; onSeek: (ply: number) => void }

export function MoveList({ sans, ply, onSeek }: MoveListProps) {
  const viewport = useRef<HTMLDivElement>(null)
  const rows = []
  for (let i = 0; i < sans.length; i += 2)
    rows.push({ n: i / 2 + 1, white: sans[i], black: sans[i + 1] })

  useEffect(() => {
    if (ply === 0) viewport.current?.scrollTo(0, 0)
    else
      viewport.current?.querySelector("[aria-current=step]")?.scrollIntoView({ block: "nearest" })
  }, [ply])

  function move(san: string | undefined, index: number) {
    if (!san) return null
    return (
      <Button
        aria-current={ply === index ? "step" : undefined}
        aria-label={`Move ${Math.ceil(index / 2)} ${index % 2 ? "White" : "Black"} ${san}`}
        className="rounded-lg px-3 py-1.5 text-left font-semibold hover:bg-hover aria-[current=step]:bg-brass/15 aria-[current=step]:text-brass"
        onClick={() => onSeek(index)}
      >
        {san}
      </Button>
    )
  }

  return (
    <ScrollArea className="relative min-h-[72px] flex-1">
      <ScrollAreaViewport ref={viewport} role="region" aria-label="Moves" className="h-full w-full">
        <ScrollAreaContent>
          {rows.length === 0 ? (
            <p className="py-5 text-center text-sm text-ink-faint">Your moves will appear here.</p>
          ) : (
            <ol className="m-0 list-none py-1 text-[15px] tabular-nums">
              {rows.map(({ n, white, black }) => (
                <li
                  key={n}
                  className="grid grid-cols-[48px_1fr_1fr] items-center rounded-lg py-0.5 even:bg-well"
                >
                  <span className="pl-3 text-ink-dim">{n}.</span>
                  {move(white, n * 2 - 1)}
                  {move(black, n * 2)}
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
