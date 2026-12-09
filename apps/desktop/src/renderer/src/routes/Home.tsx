import {
  isFullStrength,
  parseTimeControl,
  STRENGTH_PRESETS,
  strengthLabel,
  TIME_CONTROLS,
  type TimeControlId,
  trackPieces,
} from "@chess/game"
import { Board, PlayerCard } from "@chess/ui"
import { Link } from "@tanstack/react-router"
import { Radio, RadioGroup } from "@ui-sdk/react/radio"
import { Chess } from "chess.js"
import { useEffect, useState } from "react"
import { Rail } from "../components/AppHeader"
import { useStreaks } from "../data/hooks"
import type { Side } from "../router"

const START_PIECES = trackPieces(new Chess())
const SETUP_KEY = "last-setup"

type Setup = { elo: number; side: Side; time: TimeControlId }

function loadSetup(): Setup {
  try {
    const saved = JSON.parse(localStorage.getItem(SETUP_KEY) ?? "null") as Partial<Setup> | null
    return { elo: 1900, side: "white", time: "10+0", ...saved }
  } catch {
    return { elo: 1900, side: "white", time: "10+0" }
  }
}

const SIDES: { value: Side; label: string; colors: ("w" | "b")[]; phrase: string }[] = [
  { value: "white", label: "White", colors: ["w"], phrase: "White" },
  { value: "random", label: "Random", colors: ["w", "b"], phrase: "either colour" },
  { value: "black", label: "Black", colors: ["b"], phrase: "Black" },
]

/** How a clock reads on its button: "10:00" for 10+0, "3+2" when moves add time. */
function clockFace(id: TimeControlId): string {
  if (id === "Untimed") return "None"
  const [minutes, increment] = id.split("+")
  return increment === "0" ? `${minutes}:00` : id
}

function clockName(id: TimeControlId): string {
  if (id === "Untimed") return "No clock"
  const [minutes, increment] = id.split("+")
  return increment === "0"
    ? `${minutes} minutes each`
    : `${minutes} minutes each, plus ${increment} seconds a move`
}

const option =
  "rounded-xl border-2 border-line-strong bg-ground text-ink-faint hover:border-ink-dim data-checked:border-brass data-checked:text-ink"

export function HomeScreen() {
  const [setup, setSetup] = useState(loadSetup)
  const { elo, side, time } = setup
  const label = strengthLabel(elo)
  const full = isFullStrength(elo)
  const sidePhrase = SIDES.find((item) => item.value === side)?.phrase ?? "White"

  useEffect(() => localStorage.setItem(SETUP_KEY, JSON.stringify(setup)), [setup])

  const change = (patch: Partial<Setup>) => setSetup((current) => ({ ...current, ...patch }))
  const control = parseTimeControl(time)
  const readClock = control ? () => control.initialMs : null

  return (
    <div className="flex h-screen overflow-hidden pl-22">
      <Rail current="play" />

      {/* The board takes the biggest square the window allows, with a nameplate above and below. */}
      <main inert className="min-w-0 flex-1 px-8 py-8 [container-type:size]">
        <div className="mx-auto flex h-full w-(--board) flex-col justify-center gap-3.5 [--board:min(100cqh_-_150px,100cqw,720px)]">
          <PlayerCard
            plate
            name="Stockfish"
            detail={full ? "Full strength" : `${label}, about ${elo}`}
            color={side === "black" ? "w" : "b"}
            readClock={readClock}
            active={false}
          />
          <div className="rounded-[22px] bg-sunk p-3.5 shadow-[0_30px_60px_-30px_rgb(5_8_14/0.9)]">
            <Board
              pieces={START_PIECES}
              orientation={side === "black" ? "b" : "w"}
              label={`Starting position, seen from ${side === "black" ? "Black" : "White"}’s side`}
            />
          </div>
          <PlayerCard
            plate
            name="You"
            detail={side === "random" ? "White or Black" : side === "black" ? "Black" : "White"}
            color={side === "black" ? "b" : "w"}
            readClock={readClock}
            active={false}
          />
        </div>
      </main>

      <aside
        aria-labelledby="setup-title"
        className="flex w-[440px] shrink-0 flex-col gap-5 overflow-hidden bg-panel px-8 pt-8 pb-6"
      >
        <h1 id="setup-title" className="m-0 text-2xl font-[800] [font-stretch:112%]">
          Next game
        </h1>

        <div className="flex flex-col gap-2">
          <span id="opponent-label" className="text-sm font-[650] text-ink-faint">
            Opponent
          </span>
          <RadioGroup
            aria-labelledby="opponent-label"
            value={label}
            onValueChange={(value) => {
              const preset = STRENGTH_PRESETS.find((item) => item.name === value)
              if (preset) change({ elo: preset.elo })
            }}
            className="grid grid-cols-2 gap-0.5 rounded-2xl bg-ground p-1"
          >
            {STRENGTH_PRESETS.map((preset) => {
              const on = preset.name === label
              return (
                <Radio
                  key={preset.name}
                  value={preset.name}
                  className="flex min-h-11 items-center gap-2 rounded-xl px-3 text-left text-[15px] font-[550] text-ink-soft hover:bg-hover data-checked:bg-brass data-checked:font-[750] data-checked:text-on-brass"
                >
                  <span className="flex-1">{preset.name}</span>
                  <span
                    className={`text-[15px] tabular-nums ${on ? "text-on-brass-muted" : "text-ink-dim"}`}
                  >
                    {isFullStrength(preset.elo) ? "Max" : on ? elo : preset.elo}
                  </span>
                </Radio>
              )
            })}
          </RadioGroup>
        </div>

        <div className="flex flex-col gap-2">
          <span id="side-label" className="text-sm font-[650] text-ink-faint">
            You play
          </span>
          <RadioGroup
            aria-labelledby="side-label"
            value={side}
            onValueChange={(value) => value && change({ side: value as Side })}
            className="grid grid-cols-3 gap-2"
          >
            {SIDES.map((item) => (
              <Radio
                key={item.value}
                value={item.value}
                className={`${option} flex min-h-[76px] flex-col items-center justify-center gap-1.5 text-[13px] font-[650]`}
              >
                <span className="flex gap-1">
                  {item.colors.map((color) => (
                    <span
                      key={color}
                      aria-hidden="true"
                      data-slot="chessboard-piece"
                      data-color={color}
                      className="flex size-8 items-center justify-center rounded-lg bg-[#c9d0db] text-[23px]! data-[color=w]:bg-[#f8f6f1]"
                    >
                      {"\u265A\uFE0E"}
                    </span>
                  ))}
                </span>
                {item.label}
              </Radio>
            ))}
          </RadioGroup>
        </div>

        <div className="flex flex-col gap-2">
          <span id="clock-label" className="text-sm font-[650] text-ink-faint">
            Clock
          </span>
          <RadioGroup
            aria-labelledby="clock-label"
            value={time}
            onValueChange={(value) => value && change({ time: value as TimeControlId })}
            className="grid grid-cols-6 gap-1.5"
          >
            {TIME_CONTROLS.map((id) => (
              <Radio
                key={id}
                value={id}
                aria-label={clockName(id)}
                className={`${option} min-h-12 px-0 text-[15px] font-[750] tabular-nums`}
              >
                {clockFace(id)}
              </Radio>
            ))}
          </RadioGroup>
        </div>

        <Link
          to="/game"
          search={{ ...setup, game: Date.now() }}
          className="flex min-h-14 items-center justify-center rounded-[14px] bg-brass px-4 text-[17px] font-[800] text-on-brass no-underline hover:bg-brass-hi"
        >
          {full
            ? `Play full-strength Stockfish as ${sidePhrase}`
            : `Play ${label} as ${sidePhrase}`}
        </Link>

        <StreakStrip />
      </aside>
    </div>
  )
}

/** This week's games as dots, and the streak in one plain sentence. */
function StreakStrip() {
  const { games, puzzles } = useStreaks()
  const days = (n: number) => `${n} day${n === 1 ? "" : "s"}`
  return (
    <div className="mt-auto flex flex-wrap items-center gap-3.5 border-t border-line-strong pt-[18px]">
      <ol aria-label="Games, the last seven days" className="m-0 flex list-none gap-[5px] p-0">
        {games.week.map((day, i) => (
          <li
            // biome-ignore lint/suspicious/noArrayIndexKey: the seven days in order
            key={i}
            aria-label={`${day.today ? "Today" : day.label}: ${day.done ? "played" : "not yet"}`}
            className={`size-3.5 rounded-full ${
              day.done
                ? "bg-brass"
                : day.today
                  ? "border-[1.5px] border-dashed border-brass"
                  : "border-[1.5px] border-line-strong"
            }`}
          />
        ))}
      </ol>
      <p className="m-0 text-sm text-ink-soft">
        {games.current ? (
          <>
            <span className="font-bold text-ink">{days(games.current)} of games in a row.</span>
            {games.best > games.current && ` Best is ${games.best}.`}
          </>
        ) : (
          "Play a game today to start a streak."
        )}
        {puzzles.current > 0 && ` Puzzles: ${days(puzzles.current)}.`}
      </p>
    </div>
  )
}
