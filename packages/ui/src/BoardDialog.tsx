import { Button } from "@ui-sdk/react/button"
import { Dialog, DialogTrigger } from "@ui-sdk/react/dialog"
import type { ReactNode } from "react"
import { FloatingDialogContent } from "./FloatingDialog"

export type BoardNavigation = { at: number; total: number; go: (step: number) => void }

export function BoardDialog({
  title,
  description,
  navigation,
  children,
}: {
  title: string
  description: ReactNode
  navigation: BoardNavigation
  children: ReactNode
}) {
  const { at, total, go } = navigation
  const label = `Expand ${title} board`
  return (
    <Dialog modal={false} closeOnOutsidePress>
      <DialogTrigger
        aria-label={label}
        title={label}
        className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-ink-soft hover:bg-hover hover:text-ink data-open:text-brass"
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
          <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
        </svg>
      </DialogTrigger>
      <FloatingDialogContent
        title={title}
        closeLabel="Return board to chat"
        className="floating-board"
        onKeyDown={(event) => {
          if (event.key === "Escape") return
          event.stopPropagation()
          if (event.metaKey || event.ctrlKey || event.altKey) return
          const steps: Record<string, number> = {
            Home: 0,
            ArrowLeft: at - 1,
            ArrowRight: at + 1,
            End: total,
          }
          const step = steps[event.key]
          if (step === undefined) return
          event.preventDefault()
          if (step >= 0 && step <= total && step !== at) go(step)
        }}
      >
        <div inert className="shrink-0 overflow-hidden rounded-lg">
          {children}
        </div>
        <p
          aria-live="polite"
          className="m-0 min-h-0 flex-1 overflow-auto px-1 text-[15px] leading-snug text-ink-soft"
        >
          {description}
        </p>
        <BoardSteps navigation={navigation} />
      </FloatingDialogContent>
    </Dialog>
  )
}

export function BoardSteps({
  navigation,
  inlineTitle,
}: {
  navigation: BoardNavigation
  inlineTitle?: string
}) {
  const large = !inlineTitle
  const { at, total, go } = navigation
  const step = (label: string, path: string, target: number) => (
    <Button
      aria-label={inlineTitle ? `${label} in ${inlineTitle}` : label}
      title={label}
      onClick={() => go(target)}
      disabled={target === at || target < 0 || target > total}
      focusableWhenDisabled
      className={`inline-flex shrink-0 items-center justify-center rounded-lg text-ink-soft hover:bg-hover hover:text-ink aria-disabled:opacity-35 ${large ? "size-11" : "size-9"}`}
    >
      <svg
        aria-hidden="true"
        width={large ? 22 : 18}
        height={large ? 22 : 18}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d={path} />
      </svg>
    </Button>
  )
  return (
    <div className="flex shrink-0 items-center gap-1">
      {step("First move", "M6 5v14m12-14-8 7 8 7", 0)}
      {step("Previous move", "m15 18-6-6 6-6", at - 1)}
      <span
        className={`flex-1 text-center text-ink-faint tabular-nums ${large ? "text-base" : "text-[13px]"}`}
      >
        {at} / {total}
      </span>
      {step("Next move", "m9 18 6-6-6-6", at + 1)}
      {step("Last move", "M18 5v14M6 5l8 7-8 7", total)}
    </div>
  )
}
