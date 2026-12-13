import { MoveList } from "@chess/ui"
import { Button } from "@ui-sdk/react/button"
import { Icon, toolButton } from "./AppHeader"

export function MoveHistory({
  sans,
  ply,
  seek,
}: {
  sans: string[]
  ply: number
  seek: (ply: number) => void
}) {
  const length = sans.length
  const live = ply === length
  return (
    <section aria-label="Move history" className="flex min-h-40 flex-1 flex-col">
      <div className="grid grid-cols-[48px_1fr_1fr] border-b border-line-strong pb-2 text-xs font-semibold text-ink-faint [&>span]:pl-3">
        <span>No.</span>
        <span>White</span>
        <span>Black</span>
      </div>
      <MoveList sans={sans} ply={ply} onSeek={seek} />
      <div className="flex justify-evenly border-y border-line-strong py-1">
        <Button
          aria-label="Starting position"
          title="Starting position (Home)"
          className={toolButton}
          disabled={!ply}
          onClick={() => seek(0)}
        >
          <Icon path="M6 5v14m12-14-8 7 8 7" />
        </Button>
        <Button
          aria-label="Previous move"
          title="Previous move (←)"
          className={toolButton}
          disabled={!ply}
          onClick={() => seek(ply - 1)}
        >
          <Icon path="m15 5-7 7 7 7" />
        </Button>
        <Button
          aria-label="Next move"
          title="Next move (→)"
          className={toolButton}
          disabled={live}
          onClick={() => seek(ply + 1)}
        >
          <Icon path="m9 5 7 7-7 7" />
        </Button>
        <Button
          aria-label="Latest move"
          title="Latest move (End)"
          className={toolButton}
          disabled={live}
          onClick={() => seek(length)}
        >
          <Icon path="M18 5v14M6 5l8 7-8 7" />
        </Button>
      </div>
    </section>
  )
}
