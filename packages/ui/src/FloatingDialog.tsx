import { DialogClose, DialogContent, DialogTitle } from "@ui-sdk/react/dialog"
import { type KeyboardEventHandler, type ReactNode, useRef, useState } from "react"

export function FloatingDialogContent({
  title,
  closeLabel,
  className,
  onKeyDown,
  children,
}: {
  title: string
  closeLabel: string
  className: string
  onKeyDown?: KeyboardEventHandler
  children: ReactNode
}) {
  const panel = useRef<HTMLDivElement>(null)
  const grab = useRef<{ x: number; y: number } | null>(null)
  const [at, setAt] = useState<{ x: number; y: number } | null>(null)
  return (
    <DialogContent
      ref={panel}
      initialFocus="content"
      onKeyDown={onKeyDown}
      style={{
        left: `clamp(12px, ${at ? `${at.x}px` : "var(--float-x)"}, 100vw - var(--float-w) - 12px)`,
        top: `clamp(12px, ${at ? `${at.y}px` : "var(--float-y)"}, 100vh - var(--float-h) - 12px)`,
      }}
      className={`popup fixed inset-auto z-50 m-0 flex h-(--float-h) w-(--float-w) flex-col gap-2 rounded-2xl border border-line-strong bg-panel p-3 text-ink shadow-2xl ${className}`}
    >
      <div
        className="flex shrink-0 cursor-grab touch-none items-center gap-2 select-none active:cursor-grabbing"
        onPointerDown={(event) => {
          if (event.button !== 0 || (event.target as Element).closest("button")) return
          const rect = panel.current?.getBoundingClientRect()
          if (!rect) return
          event.currentTarget.setPointerCapture(event.pointerId)
          grab.current = { x: event.clientX - rect.left, y: event.clientY - rect.top }
        }}
        onPointerMove={(event) => {
          if (!grab.current) return
          setAt({ x: event.clientX - grab.current.x, y: event.clientY - grab.current.y })
        }}
        onLostPointerCapture={() => {
          grab.current = null
        }}
      >
        <DialogTitle className="m-0 flex-1 truncate pl-2 text-[17px] font-bold">
          {title}
        </DialogTitle>
        <DialogClose
          aria-label={closeLabel}
          title={closeLabel}
          className="flex size-10 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:bg-hover hover:text-ink"
        >
          <svg
            aria-hidden="true"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />
          </svg>
        </DialogClose>
      </div>
      {children}
    </DialogContent>
  )
}
