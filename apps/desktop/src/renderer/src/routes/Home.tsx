import {
  isFullStrength,
  MAX_ELO,
  MIN_ELO,
  STRENGTH_PRESETS,
  strengthLabel,
  TIME_CONTROLS,
  type TimeControlId,
  trackPieces,
} from "@chess/game"
import { Board } from "@chess/ui"
import { Link } from "@tanstack/react-router"
import { Field, FieldLabel } from "@ui-sdk/react/field"
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@ui-sdk/react/segmented-control"
import {
  Slider,
  SliderControl,
  SliderIndicator,
  SliderThumb,
  SliderTrack,
} from "@ui-sdk/react/slider"
import { Toggle } from "@ui-sdk/react/toggle"
import { Chess } from "chess.js"
import { useEffect, useState } from "react"
import { AppHeader } from "../components/AppHeader"
import { primaryButton, segmented, segmentedIndicator, segmentedItem } from "../components/styles"
import type { Side } from "../router"
import { MainNav } from "./Games"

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

const SIDE_LABELS: Record<Side, string> = { white: "White", random: "Random", black: "Black" }

export function HomeScreen() {
  const [setup, setSetup] = useState(loadSetup)
  const { elo, side, time } = setup
  const label = strengthLabel(elo)
  const full = isFullStrength(elo)

  useEffect(() => localStorage.setItem(SETUP_KEY, JSON.stringify(setup)), [setup])

  const change = (patch: Partial<Setup>) => setSetup((current) => ({ ...current, ...patch }))

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader end={<MainNav current="play" />} />

      <main className="mx-auto flex w-full max-w-[1360px] flex-1 flex-wrap items-center justify-center gap-[72px] px-10 py-12">
        <div inert className="min-w-0 flex-[0_1_512px]">
          <Board
            pieces={START_PIECES}
            orientation={side === "black" ? "b" : "w"}
            label={`Starting position, seen from ${side === "black" ? "Black" : "White"}’s side`}
          />
        </div>

        <section
          aria-labelledby="setup-title"
          className="flex min-w-0 max-w-[600px] flex-[1_1_480px] flex-col gap-9"
        >
          <div className="flex flex-col gap-2">
            <h1 id="setup-title" className="m-0 text-[22px] font-semibold text-ink-muted">
              Play Stockfish at
            </h1>
            <p className="m-0 flex flex-wrap items-baseline gap-x-5 gap-y-1">
              <span className="text-[132px] leading-[0.9] font-[820] tracking-[-0.04em] text-[#f2f4f8] tabular-nums [font-stretch:125%]">
                {full ? "Max" : elo}
              </span>
              <span className="text-[22px] font-[650] text-brass">{full ? "No limit" : label}</span>
            </p>
          </div>

          <Field className="flex flex-col gap-1.5">
            <FieldLabel className="text-[15px] font-semibold">Strength</FieldLabel>
            <Slider
              value={elo}
              onValueChange={(value) => change({ elo: typeof value === "number" ? value : elo })}
              min={MIN_ELO}
              max={MAX_ELO}
              step={10}
              largeStep={100}
              format={(value) =>
                isFullStrength(value) ? "Full strength" : `${value}, ${strengthLabel(value)}`
              }
            >
              <SliderControl className="relative flex h-11 cursor-pointer items-center">
                <SliderTrack className="relative h-1.5 w-full rounded-full bg-line-strong">
                  <SliderIndicator className="h-full rounded-full bg-brass/50" />
                  <SliderThumb className="size-7 rounded-full border-4 border-ground bg-brass shadow-[0_0_0_2px_var(--color-brass)] has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-brass" />
                </SliderTrack>
              </SliderControl>
            </Slider>
            <div className="flex justify-between text-[13px] text-ink-faint tabular-nums">
              <span>{MIN_ELO}</span>
              <span>Full strength</span>
            </div>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {STRENGTH_PRESETS.map((preset) => (
                <Toggle
                  key={preset.name}
                  pressed={preset.name === label}
                  onPressedChange={() => change({ elo: preset.elo })}
                  className="min-h-9 rounded-full border border-[#3a4560] px-3 text-sm text-ink-soft hover:border-ink-faint data-pressed:border-brass data-pressed:bg-brass data-pressed:text-on-brass"
                >
                  {preset.name}
                </Toggle>
              ))}
            </div>
            <p className="mt-1.5 text-[13px] text-ink-faint">
              Ratings are Stockfish’s own estimate of its playing strength.
            </p>
          </Field>

          <div className="grid grid-cols-1 gap-7 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
            <Field className="flex min-w-0 flex-col gap-2.5">
              <FieldLabel className="text-[15px] font-semibold">You play</FieldLabel>
              <SegmentedControl
                value={side}
                onValueChange={(value) => value && change({ side: value as Side })}
                className={segmented}
              >
                <SegmentedControlIndicator className={segmentedIndicator} />
                {(Object.keys(SIDE_LABELS) as Side[]).map((value) => (
                  <SegmentedControlItem key={value} value={value} className={segmentedItem}>
                    {SIDE_LABELS[value]}
                  </SegmentedControlItem>
                ))}
              </SegmentedControl>
            </Field>
            <Field className="flex min-w-0 flex-col gap-2.5">
              <FieldLabel className="text-[15px] font-semibold">Clock</FieldLabel>
              <SegmentedControl
                value={time}
                onValueChange={(value) => value && change({ time: value as TimeControlId })}
                className={segmented}
              >
                <SegmentedControlIndicator className={segmentedIndicator} />
                {TIME_CONTROLS.map((value) => (
                  <SegmentedControlItem key={value} value={value} className={segmentedItem}>
                    {value}
                  </SegmentedControlItem>
                ))}
              </SegmentedControl>
            </Field>
          </div>

          <div>
            <Link to="/game" search={{ ...setup, game: Date.now() }} className={primaryButton}>
              Start game
            </Link>
          </div>
        </section>
      </main>
    </div>
  )
}
