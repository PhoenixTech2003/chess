import { Link } from "@tanstack/react-router"
import type { ReactNode } from "react"

export function Wordmark() {
  return (
    <Link to="/" className="flex items-center gap-3 rounded-md text-ink no-underline">
      <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
        <rect x="0" y="0" width="12" height="12" fill="#d4a84b" />
        <rect x="12" y="12" width="12" height="12" fill="#d4a84b" />
        <rect x="12" y="0" width="12" height="12" fill="#34405a" />
        <rect x="0" y="12" width="12" height="12" fill="#34405a" />
      </svg>
      <span className="text-lg font-[750] [font-stretch:125%]">Chess</span>
    </Link>
  )
}

export const navLink =
  "flex min-h-11 items-center gap-2 rounded-lg px-3.5 text-[15px] text-ink-muted no-underline hover:bg-hover hover:text-ink"

export function AppHeader({ middle, end }: { middle?: ReactNode; end?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-4 border-b border-line px-10 py-3.5">
      <Wordmark />
      {middle}
      <nav aria-label="App" className="flex gap-1">
        {end}
      </nav>
    </header>
  )
}
