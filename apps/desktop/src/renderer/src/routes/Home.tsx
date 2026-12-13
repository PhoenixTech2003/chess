import { useOpening } from "@chess/core"
import {
  isFullStrength,
  OPENINGS,
  openingName,
  parseTimeControl,
  STRENGTH_PRESETS,
  strengthLabel,
  TIME_CONTROLS,
  type TimeControlId,
} from "@chess/game"
import { ChessPiece, Iris } from "@chess/ui"
import { useNavigate } from "@tanstack/react-router"
import { Button } from "@ui-sdk/react/button"
import { Radio, RadioGroup } from "@ui-sdk/react/radio"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@ui-sdk/react/select"
import {
  Slider,
  SliderControl,
  SliderIndicator,
  SliderThumb,
  SliderTrack,
} from "@ui-sdk/react/slider"
import { Switch, SwitchThumb } from "@ui-sdk/react/switch"
import { useEffect, useState } from "react"
import { AppHeader, Icon, toolButton } from "../components/AppHeader"
import { PlayBoard } from "../components/PlayBoard"
import { PromotionDialog } from "../components/PromotionDialog"
import { playMoveSound } from "../game/board-sounds"
import type { Side } from "../router"
import { useSettings } from "../settings"

const SETUP_KEY = "last-setup"
type Setup = { elo: number; side: Side; time: TimeControlId }
function loadSetup(): Setup {
  const defaults: Setup = { elo: 1900, side: "white", time: "10+0" }
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(SETUP_KEY) ?? "null") }
  } catch {
    return defaults
  }
}
const sides = ["white", "random", "black"] as const

function clockName(id: TimeControlId): string {
  if (id === "Untimed") return "Untimed"
  const [minutes, increment] = id.split("+")
  return increment === "0"
    ? `${minutes} minutes each`
    : `${minutes} minutes each, plus ${increment} seconds a move`
}

const choices = [
  { value: "", label: "Standard position" },
  ...OPENINGS.map(([value, label]) => ({ value, label })).sort(
    (a, b) => a.label.localeCompare(b.label) || a.value.length - b.value.length,
  ),
]

export function HomeScreen({ practice }: { practice?: string }) {
  const { settings, update } = useSettings()
  const opening = useOpening(practice ?? "", settings.boardSounds ? playMoveSound : undefined)
  const [setup, setSetup] = useState<Setup>(() =>
    practice ? { ...loadSetup(), side: opening.turn === "w" ? "white" : "black" } : loadSetup(),
  )
  const { elo, side, time } = setup
  const navigate = useNavigate()
  const { line, turn, over } = opening
  const items = choices.some((o) => o.value === line)
    ? choices
    : [{ value: line, label: openingName(line.split(" ")) ?? "Custom position" }, ...choices]
  const player = side === "black" ? "b" : "w"
  const control = parseTimeControl(time)
  const level = strengthLabel(elo)
  const full = isFullStrength(elo)
  useEffect(() => localStorage.setItem(SETUP_KEY, JSON.stringify(setup)), [setup])

  return (
    <div className="play-space">
      <AppHeader current="play" />
      <PlayBoard
        {...opening.board}
        player={player}
        orientation={player}
        label={`Opening board. ${turn === "w" ? "White" : "Black"} to move. Play either side to set up a game.`}
        playerDetail={side === "random" ? "Random colour" : side === "white" ? "White" : "Black"}
        engineDetail={full ? level : `${level} · ${elo} Elo`}
        readClock={() => control?.initialMs ?? null}
      />
      <aside className="play-panel" aria-labelledby="setup-title">
        <h1 className="scene" id="setup-title">
          New game
        </h1>
        <div className="setup">
          <div>
            <div className="flex items-center justify-between">
              <span className="setup-label">Opponent strength</span>
              <span className="text-sm font-semibold text-brass">
                {full ? level : `${level} · ${elo}`}
              </span>
            </div>
            <Slider
              aria-label="Stockfish strength"
              value={STRENGTH_PRESETS.findIndex((p) => p.name === level)}
              onValueChange={(index) => {
                const preset = STRENGTH_PRESETS[index]
                if (preset) setSetup({ ...setup, elo: preset.elo })
              }}
              min={0}
              max={STRENGTH_PRESETS.length - 1}
              step={1}
              format={(i) => STRENGTH_PRESETS[i]?.name ?? ""}
            >
              <SliderControl className="flex h-8 cursor-pointer items-center px-2">
                <SliderTrack className="relative h-[5px] w-full rounded-full bg-line-strong">
                  <SliderIndicator className="rounded-full bg-brass" />
                  <span
                    className="pointer-events-none absolute -inset-x-1 inset-y-0 flex items-center justify-between"
                    aria-hidden="true"
                  >
                    {STRENGTH_PRESETS.map((p) => (
                      <span
                        key={p.elo}
                        className={`size-2 rounded-full ${p.elo <= elo ? "bg-brass" : "bg-ink-dim"}`}
                      />
                    ))}
                  </span>
                  <SliderThumb
                    aria-label="Opponent strength"
                    className="size-[18px] rounded-full border-[4px] border-brass bg-white shadow-md has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brass"
                  />
                </SliderTrack>
              </SliderControl>
            </Slider>
            <div className="flex justify-between text-xs text-ink-faint">
              <span>Novice</span>
              <span>Full strength</span>
            </div>
          </div>
          <div>
            <div className="flex items-center justify-between">
              <span className="setup-label" id="opening">
                Opening
              </span>
              <span role="status" className={over ? "text-danger" : "text-xs text-ink-faint"}>
                {over
                  ? "Game over · undo a move"
                  : line
                    ? `${turn === "w" ? "White" : "Black"} to move`
                    : "Or play on the board"}
              </span>
            </div>
            <div className="options flex gap-1">
              <Select
                items={items}
                value={line}
                onValueChange={(v) => {
                  if (typeof v === "string") opening.change(v)
                }}
              >
                <SelectTrigger
                  aria-labelledby="opening"
                  title={line}
                  className="setup-choice min-w-0 flex-1 justify-start! px-3"
                >
                  <Icon size={18} path="M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14" />
                  <SelectValue className="truncate" />
                  <span className="ml-auto">
                    <Icon path="m6 9 6 6 6-6" size={17} />
                  </span>
                </SelectTrigger>
                <SelectContent className="popup max-h-[min(370px,var(--available-height))] min-w-(--anchor-width) overflow-y-auto rounded-xl border border-line-strong bg-panel p-1.5 text-ink shadow-xl">
                  {items.map((o) => (
                    <SelectItem
                      value={o.value}
                      key={o.value}
                      className="cursor-pointer rounded-lg px-3 py-2 text-sm data-highlighted:bg-hover data-selected:text-brass"
                    >
                      <span className="block font-semibold">{o.label}</span>
                      {o.value && (
                        <span className="block max-w-60 truncate text-xs text-ink-faint">
                          {o.value}
                        </span>
                      )}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {line && (
                <>
                  <Button
                    className={toolButton}
                    aria-label="Undo opening move"
                    title="Undo opening move"
                    onClick={opening.undo}
                  >
                    <Icon path="m9 5-6 5 6 5M4 10h10a5 5 0 0 1 0 10h-2" />
                  </Button>
                  <Button
                    className={toolButton}
                    aria-label="Reset board"
                    title="Reset board"
                    onClick={() => opening.change("")}
                  >
                    <Icon path="M3 11a9 9 0 1 1 2 7M3 5v6h6" />
                  </Button>
                </>
              )}
            </div>
          </div>
          <div>
            <span id="clock" className="setup-label">
              Time control
            </span>
            <RadioGroup
              aria-labelledby="clock"
              value={time}
              onValueChange={(v) => v && setSetup({ ...setup, time: v as TimeControlId })}
              className="options grid grid-cols-3"
            >
              {TIME_CONTROLS.map((id) => (
                <Radio
                  key={id}
                  value={id}
                  aria-label={clockName(id)}
                  title={clockName(id)}
                  className="setup-choice tabular-nums"
                >
                  {id === "Untimed" ? (
                    <Icon
                      path="M12 12C9 7 8 7 6 7a5 5 0 0 0 0 10c5 0 7-10 12-10a5 5 0 1 1 0 10c-2 0-3 0-6-5Z"
                      size={23}
                    />
                  ) : id.endsWith("+0") ? (
                    `${id.split("+")[0]} min`
                  ) : (
                    id.replace("+", " + ")
                  )}
                </Radio>
              ))}
            </RadioGroup>
          </div>
          <div>
            <span id="side" className="setup-label">
              Play as
            </span>
            <RadioGroup
              aria-labelledby="side"
              value={side}
              onValueChange={(v) => v && setSetup({ ...setup, side: v as Side })}
              className="options grid grid-cols-3"
            >
              {sides.map((value) => (
                <Radio key={value} value={value} className="setup-choice">
                  <span className="relative size-6">
                    <ChessPiece
                      color={value === "black" ? "b" : "w"}
                      type="k"
                      className="size-full drop-shadow-[0_0_1px_#ffffffbb]"
                    />
                    {value === "random" && (
                      <ChessPiece
                        color="b"
                        type="k"
                        className="absolute inset-0 size-full [clip-path:inset(0_0_0_50%)]"
                      />
                    )}
                  </span>
                  {value.charAt(0).toUpperCase() + value.slice(1)}
                </Radio>
              ))}
            </RadioGroup>
          </div>
          <label className="flex cursor-pointer items-center gap-3 border-t border-line pt-[clamp(8px,2vh,20px)]">
            <Iris mood={settings.coach ? "neutral" : "asleep"} size={40} />
            <span className="flex-1">
              <span className="setup-label">Coach Iris</span>
              <span className="block text-[13px] text-ink-faint">Live feedback on your moves</span>
            </span>
            <Switch
              aria-label="Coach Iris"
              className="relative h-6 w-11 rounded-full bg-ink-dim/70 data-checked:bg-brass"
              checked={settings.coach}
              onCheckedChange={(coach) => update({ coach })}
            >
              <SwitchThumb className="absolute top-1 left-1 size-4 rounded-full bg-white transition-transform data-checked:translate-x-5 data-checked:bg-on-brass motion-reduce:transition-none" />
            </Switch>
          </label>
          <Button
            disabled={over}
            onClick={() =>
              navigate({ to: "/game", search: { ...setup, opening: line, game: Date.now() } })
            }
            className="flex h-[clamp(44px,6.5vh,58px)] shrink-0 items-center justify-center gap-2 rounded-xl bg-brass text-[17px] font-bold text-on-brass hover:bg-brass-hi disabled:opacity-50"
          >
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18">
              <path fill="currentColor" d="M3 3q0-2 2-1l11 6q2 1 0 2L5 16q-2 1-2-1Z" />
            </svg>
            {line ? "Play from here" : "Start game"}
          </Button>
        </div>
      </aside>
      <PromotionDialog open={!!opening.promotion} color={turn} onChoose={opening.promote} />
    </div>
  )
}
