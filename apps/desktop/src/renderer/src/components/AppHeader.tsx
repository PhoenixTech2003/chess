import { Link } from "@tanstack/react-router"
import type { ReactNode } from "react"

export function Wordmark({ withName = true }: { withName?: boolean }) {
  return (
    <Link
      to="/"
      aria-label="Chess, home"
      className="flex items-center gap-3 rounded-md text-ink no-underline"
    >
      <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true">
        <rect x="0" y="0" width="12" height="12" fill="#d4a84b" />
        <rect x="12" y="12" width="12" height="12" fill="#d4a84b" />
        <rect x="12" y="0" width="12" height="12" fill="#34405a" />
        <rect x="0" y="12" width="12" height="12" fill="#34405a" />
      </svg>
      {withName && <span className="text-lg font-[750] [font-stretch:125%]">Chess</span>}
    </Link>
  )
}

export type RailPlace = "play" | "games" | "puzzles" | "settings"

const PLACES: { place: RailPlace; to: "/" | "/games" | "/puzzles"; label: string; icon: string }[] =
  [
    { place: "play", to: "/", label: "Play", icon: "M8 5.5v13l10.5-6.5z" },
    { place: "games", to: "/games", label: "Games", icon: "M5 4h14v16H5zM9 8h6M9 12h6M9 16h3" },
    {
      place: "puzzles",
      to: "/puzzles",
      label: "Puzzles",
      icon: "M9 4h6v4a2 2 0 1 0 4 0V8h1v12H4V8h1a2 2 0 1 0 4 0z",
    },
  ]

export const railButton =
  "flex min-h-16 w-[68px] flex-col items-center justify-center gap-1.5 rounded-[14px] text-xs font-[650] text-ink-faint no-underline hover:bg-hover hover:text-ink disabled:opacity-40 disabled:hover:bg-transparent data-[current]:bg-panel data-[current]:text-brass"

export function RailIcon({ path }: { path: string }) {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={path} />
    </svg>
  )
}

const SETTINGS_ICON =
  "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"

/**
 * The app's navigation, fixed down the left edge: a screen using it pads its left by 88px (`pl-22`). A screen that isn't one of the main places, like a
 * game in progress, passes its own `children` in place of the places.
 */
export function Rail({ current, children }: { current?: RailPlace; children?: ReactNode }) {
  return (
    <nav
      aria-label="App"
      className="fixed inset-y-0 left-0 z-10 flex w-[88px] flex-col items-center gap-1.5 overflow-y-auto bg-sunk py-[22px]"
    >
      <div className="mb-5">
        <Wordmark withName={false} />
      </div>
      {children ?? (
        <>
          {PLACES.map(({ place, to, label, icon }) => (
            <Link
              key={place}
              to={to}
              className={railButton}
              data-current={current === place ? "" : undefined}
              aria-current={current === place ? "page" : undefined}
            >
              <RailIcon path={icon} />
              {label}
            </Link>
          ))}
          <span className="flex-1" />
          <Link
            to="/settings"
            className={railButton}
            data-current={current === "settings" ? "" : undefined}
            aria-current={current === "settings" ? "page" : undefined}
          >
            <RailIcon path={SETTINGS_ICON} />
            Settings
          </Link>
        </>
      )}
    </nav>
  )
}
