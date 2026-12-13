import { BOARD_THEME_NAMES, BOARD_THEMES, type BoardTheme } from "@chess/game"
import { Link } from "@tanstack/react-router"
import {
  Menu,
  MenuContent,
  MenuGroupLabel,
  MenuItemIndicator,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
} from "@ui-sdk/react/menu"
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@ui-sdk/react/popover"
import { Toggle } from "@ui-sdk/react/toggle"
import type { ReactNode } from "react"
import chessIcon from "../../../../build/icon.svg"
import { useStreaks } from "../data/hooks"
import { useSettings } from "../settings"

const places = [
  { place: "play", to: "/", label: "Play", icon: "M8 5.5v13l10.5-6.5z" },
  {
    place: "puzzles",
    to: "/puzzles",
    label: "Puzzles",
    icon: "M9 5a3 3 0 1 1 6 0h4v5a3 3 0 1 1 0 6v4h-5a3 3 0 1 0-6 0H4v-5a3 3 0 1 0 0-6V5z",
  },
  { place: "games", to: "/games", label: "Games", icon: "M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v5l3 2" },
] as const

export function Icon({ path, size = 20 }: { path: string; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.85"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={path} />
    </svg>
  )
}

export function SpeakerIcon({ on }: { on: boolean }) {
  return (
    <Icon
      path={`M3 9h4l5-4v14l-5-4H3z ${on ? "M16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12" : "M16 10l5 5m0-5-5 5"}`}
    />
  )
}

export const toolButton =
  "inline-flex items-center justify-center gap-2 rounded-lg min-h-10 px-3 text-sm font-semibold text-ink-muted hover:bg-hover hover:text-ink disabled:opacity-40 data-pressed:text-brass aria-[current=page]:text-brass"

const styles = {
  flat: { label: "Classic 2D", icon: "M3 3h18v18H3zM3 12h18M12 3v18" },
  classic: { label: "Classic 3D", icon: "M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5M12 12v10" },
  medieval: { label: "Medieval 3D", icon: "M3 6l5 5 4-8 4 8 5-5-2 11H5L3 6Zm3 14h12M12 12v1" },
}
const colors = Object.keys(BOARD_THEMES) as BoardTheme[]
const itemStyle =
  "flex min-h-10 items-center gap-3 rounded-md px-3 text-sm font-semibold text-ink-muted data-checked:text-brass data-highlighted:bg-hover data-highlighted:text-ink"
const groupStyle = "block px-3 pt-2 pb-1 text-xs font-bold uppercase tracking-wider text-ink-faint"

function Swatch({ color }: { color: BoardTheme }) {
  const { light, dark } = BOARD_THEMES[color]
  return (
    <span
      aria-hidden="true"
      className="size-5 shrink-0 rounded-[4px] ring-1 ring-white/20"
      style={{
        background: `conic-gradient(${dark} 25%, ${light} 0 50%, ${dark} 0 75%, ${light} 0)`,
      }}
    />
  )
}

function Check() {
  return (
    <MenuItemIndicator className="ml-auto">
      <Icon path="M4 12l5 5L20 6" size={17} />
    </MenuItemIndicator>
  )
}

export function ThemeMenu() {
  const { settings, update } = useSettings()
  const style = !settings.board3D ? "flat" : settings.medievalPieces ? "medieval" : "classic"
  const name = styles[style].label
  const color = BOARD_THEME_NAMES[settings.boardTheme]
  return (
    <Menu>
      <MenuTrigger
        className={`${toolButton} shrink-0 data-open:bg-hover`}
        aria-label={`Theme, ${name}, ${color}`}
        title={`Theme · ${name} · ${color}`}
      >
        <Swatch color={settings.boardTheme} />
        Theme
        <span className="text-brass">{name}</span>
        <Icon path="M6 9l6 6 6-6" size={16} />
      </MenuTrigger>
      <MenuContent
        align="end"
        sideOffset={8}
        className="popup w-60 max-h-(--available-height) overflow-y-auto rounded-xl border border-line-strong bg-panel p-1.5 text-ink shadow-2xl"
      >
        <MenuRadioGroup
          name="style"
          value={style}
          onValueChange={(value) =>
            update({ board3D: value !== "flat", medievalPieces: value === "medieval" })
          }
        >
          <MenuGroupLabel className={groupStyle}>Board style</MenuGroupLabel>
          {Object.entries(styles).map(([value, { label, icon }]) => (
            <MenuRadioItem key={value} value={value} label={label} className={itemStyle}>
              <Icon path={icon} />
              {label}
              <Check />
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
        <MenuSeparator className="my-1 h-px bg-line" />
        <MenuRadioGroup<BoardTheme>
          name="colour"
          value={settings.boardTheme}
          onValueChange={(boardTheme) => update({ boardTheme })}
        >
          <MenuGroupLabel className={groupStyle}>Board colour</MenuGroupLabel>
          {colors.map((value) => (
            <MenuRadioItem
              key={value}
              value={value}
              label={BOARD_THEME_NAMES[value]}
              className={itemStyle}
            >
              <Swatch color={value} />
              {BOARD_THEME_NAMES[value]}
              <Check />
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
      </MenuContent>
    </Menu>
  )
}

function Streaks() {
  const { games, puzzles } = useStreaks()
  return (
    <Popover>
      <PopoverTrigger
        className={toolButton}
        aria-label={`Activity, ${games.current} day game streak`}
      >
        <Icon path="M12 2c0 6-8 8-8 13a8 8 0 0 0 16-1c0-3-2-5-3-6 0 3-2 4-2 4 1-4 0-7-3-10ZM9 18c0-2 2-3 3-5 0 2 3 3 3 5a3 3 0 0 1-6 0Z" />
        {games.current}
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={10}
        className="popup w-72 rounded-2xl border border-line-strong bg-panel p-5 text-ink shadow-2xl"
      >
        <PopoverTitle className="text-lg font-bold">Last 7 days</PopoverTitle>
        {(
          [
            ["Games", games],
            ["Puzzles", puzzles],
          ] as const
        ).map(([title, streak]) => {
          return (
            <section key={title} className="mt-4 text-sm">
              <div className="flex justify-between">
                <b>{title}</b>
                <span>{streak.current} day streak</span>
              </div>
              <ol className="my-2 flex justify-between">
                {streak.week.map((day, index) => (
                  <li
                    // biome-ignore lint/suspicious/noArrayIndexKey: fixed seven-day window
                    key={`${day.label}-${index}`}
                    aria-label={`${day.today ? "Today" : day.label}, ${day.done ? "done" : "not yet"}`}
                    className={`grid size-7 place-items-center rounded-full text-xs ${day.done ? "bg-brass text-on-brass" : "bg-hover"} ${day.today ? "ring ring-brass" : ""}`}
                  >
                    {day.label}
                  </li>
                ))}
              </ol>
              <span className="text-ink-faint">
                Best streak of {streak.best} {streak.best === 1 ? "day" : "days"}
              </span>
            </section>
          )
        })}
      </PopoverContent>
    </Popover>
  )
}

export function AppHeader({
  current,
  children,
}: {
  current?: "play" | "puzzles" | "games" | "settings"
  children?: ReactNode
}) {
  const { settings, update } = useSettings()
  return (
    <header className="fixed inset-x-0 top-0 z-10 h-(--header) border-b border-line bg-ground">
      <nav
        aria-label="App"
        className="mx-auto flex h-full max-w-[1550px] items-center gap-1 px-[4vw]"
      >
        <span className="mr-[4vw] inline-flex items-center gap-2 text-[23px] font-[800] tracking-tight">
          <img alt="" src={chessIcon} className="size-10" />
          Chess
        </span>
        {children ??
          places.map(({ place, to, label, icon }) => (
            <Link
              key={place}
              to={to}
              aria-current={current === place ? "page" : undefined}
              data-current={current === place ? "" : undefined}
              className="relative flex h-full items-center gap-2 px-5 text-[15px] font-semibold text-ink-muted hover:text-ink data-current:text-brass data-current:after:absolute data-current:after:inset-x-3 data-current:after:bottom-0 data-current:after:h-[3px] data-current:after:rounded-t data-current:after:bg-brass"
            >
              <Icon path={icon} />
              {label}
            </Link>
          ))}
        <span className="flex-1" />
        {!children && (
          <>
            <Streaks />
            <span className="mx-2 h-5 border-l border-line-strong" />
          </>
        )}
        {current !== "settings" && <ThemeMenu />}
        <Toggle
          aria-label="Board sounds"
          title="Board sounds"
          className={toolButton}
          pressed={settings.boardSounds}
          onPressedChange={(boardSounds) => update({ boardSounds })}
        >
          <SpeakerIcon on={settings.boardSounds} />
        </Toggle>
        {!children && (
          <Link
            to="/settings"
            title="Settings"
            aria-label="Settings"
            aria-current={current === "settings" ? "page" : undefined}
            className={toolButton}
          >
            <Icon path={SETTINGS_ICON} />
          </Link>
        )}
      </nav>
    </header>
  )
}
const SETTINGS_ICON =
  "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"
