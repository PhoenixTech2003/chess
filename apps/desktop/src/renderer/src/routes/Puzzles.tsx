import { DIFFICULTIES, PUZZLE_SECTIONS } from "@chess/core"
import { Iris } from "@chess/ui"
import { Link, useNavigate } from "@tanstack/react-router"
import { Field, FieldLabel } from "@ui-sdk/react/field"
import { Input } from "@ui-sdk/react/input"
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@ui-sdk/react/segmented-control"
import { useEffect, useState } from "react"
import type { PuzzleDifficulty } from "../../../shared/api"
import { AppHeader } from "../components/AppHeader"
import { segmented, segmentedIndicator, segmentedItem } from "../components/styles"
import { useOwnPuzzles, usePuzzleStats } from "../data/hooks"
import { MainNav } from "./Games"

const DIFFICULTY_KEY = "puzzle-difficulty"
const sectionId = (title: string) => `puzzles-${title.toLowerCase().replace(/\W+/g, "-")}`

const card =
  "flex min-h-[96px] flex-col justify-between gap-2 rounded-xl border border-line bg-well p-4 text-ink no-underline transition-colors hover:border-brass hover:bg-panel focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass motion-reduce:transition-none"

/** Choose what to practise, then start an endless run of puzzles. */
export function PuzzlesScreen() {
  const [difficulty, setDifficulty] = useState<PuzzleDifficulty>(() => {
    const saved = localStorage.getItem(DIFFICULTY_KEY)
    return DIFFICULTIES.find((item) => item.value === saved)?.value ?? "normal"
  })
  const stats = usePuzzleStats()
  const mine = useOwnPuzzles().length
  const [query, setQuery] = useState("")
  const navigate = useNavigate()

  // Every word typed has to start a word in the theme's name, description or section.
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const matches = (text: string) => {
    const own = text.toLowerCase().split(/[^\p{L}\d/]+/u)
    return words.every((word) => own.some((each) => each.startsWith(word)))
  }
  const sections = PUZZLE_SECTIONS.map((section) => ({
    ...section,
    kinds: section.kinds.filter((kind) => matches(`${kind.name} ${kind.about} ${section.title}`)),
  })).filter((section) => section.kinds.length > 0)
  const showMine = !!mine && matches("your mistakes my own games")

  useEffect(() => localStorage.setItem(DIFFICULTY_KEY, difficulty), [difficulty])

  const line = !stats
    ? "Pick something. I’ll keep them coming."
    : stats.streak >= 5
      ? `${stats.streak} in a row. Don’t you dare break it.`
      : stats.solvedToday
        ? `${stats.solvedToday} solved today. One more?`
        : "Pick something. I’ll keep them coming."

  return (
    <div className="flex h-screen flex-col overflow-hidden">
      <AppHeader end={<MainNav current="puzzles" />} />
      <main className="mx-auto grid min-h-0 w-full max-w-[1360px] flex-1 grid-cols-[minmax(0,1fr)_340px] gap-10 px-10 pt-8 pb-8">
        <div className="flex min-h-0 flex-col gap-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-col gap-1">
              <h1 className="m-0 text-[32px] font-[750] [font-stretch:112%]">Puzzles</h1>
              <p className="m-0 text-[15px] text-ink-faint">
                Pick a kind and they keep coming. Solve one and the next slides in; scroll down to
                skip.
              </p>
            </div>
            <Field className="flex items-center gap-3">
              <FieldLabel className="text-[15px] font-semibold">Difficulty</FieldLabel>
              <SegmentedControl
                value={difficulty}
                onValueChange={(value) => value && setDifficulty(value as PuzzleDifficulty)}
                className={`${segmented} w-[320px]`}
              >
                <SegmentedControlIndicator className={segmentedIndicator} />
                {DIFFICULTIES.map((item) => (
                  <SegmentedControlItem
                    key={item.value}
                    value={item.value}
                    className={segmentedItem}
                  >
                    {item.name}
                  </SegmentedControlItem>
                ))}
              </SegmentedControl>
            </Field>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Input
              type="search"
              aria-label="Search puzzle themes"
              placeholder="Search themes"
              value={query}
              onChange={(event) => setQuery(event.currentTarget.value)}
              onKeyDown={(event) => {
                const first = sections[0]?.kinds[0]
                if (event.key === "Enter" && words.length && first) {
                  void navigate({ to: "/puzzles/play", search: { kind: first.value, difficulty } })
                }
                if (event.key === "Escape") setQuery("")
              }}
              className="mr-2 min-h-10 w-[240px] rounded-[10px] border border-line-strong bg-sunk px-3.5 text-[15px] text-ink placeholder:text-ink-dim"
            />
            {sections.map((section) => (
              <button
                key={section.title}
                type="button"
                onClick={() =>
                  document
                    .getElementById(sectionId(section.title))
                    ?.scrollIntoView({ behavior: "smooth", block: "start" })
                }
                className="rounded-full border border-line px-3 py-1.5 text-sm text-ink-soft hover:border-line-strong hover:bg-hover hover:text-ink"
              >
                {section.title}
              </button>
            ))}
          </div>

          <nav
            aria-label="Kinds of puzzle"
            className="flex min-h-0 flex-col gap-6 overflow-y-auto pr-1 pb-1 [scrollbar-width:thin] [scrollbar-color:var(--color-line-strong)_transparent]"
          >
            {showMine ? (
              <Link
                to="/puzzles/play"
                search={{ kind: "mine", difficulty }}
                className={`${card} min-h-0 shrink-0 flex-row items-center border-brass/60 bg-[linear-gradient(90deg,rgb(212_168_75/0.12),transparent_60%)]`}
              >
                <span className="flex flex-col gap-1">
                  <span className="text-lg font-bold">Your mistakes</span>
                  <span className="text-sm text-ink-faint">
                    {mine} positions from your reviewed games where there was something better.
                  </span>
                </span>
                <span className="rounded-lg bg-brass px-4 py-2 text-[15px] font-bold text-on-brass">
                  Start
                </span>
              </Link>
            ) : null}
            {sections.length === 0 && !showMine && (
              <p className="m-0 text-[15px] text-ink-faint">
                No themes match “{query}”. Try a word like mate, fork or endgame.
              </p>
            )}
            {sections.map((section) => (
              <section
                key={section.title}
                id={sectionId(section.title)}
                aria-labelledby={`${sectionId(section.title)}-title`}
                className="flex scroll-mt-1 flex-col gap-3"
              >
                <h2
                  id={`${sectionId(section.title)}-title`}
                  className="m-0 text-[17px] font-[650] text-ink-soft"
                >
                  {section.title}
                </h2>
                <div className="grid grid-cols-4 gap-3">
                  {section.kinds.map((kind) => (
                    <Link
                      key={kind.value}
                      to="/puzzles/play"
                      search={{ kind: kind.value, difficulty }}
                      className={card}
                    >
                      <span className="text-[17px] font-bold">{kind.name}</span>
                      <span className="text-sm leading-snug text-ink-faint">{kind.about}</span>
                    </Link>
                  ))}
                </div>
              </section>
            ))}
          </nav>
          <p className="m-0 text-[13px] text-ink-dim">
            Puzzles come from Lichess’s free puzzle database, made from real games.
          </p>
        </div>

        <aside aria-label="Iris and your form" className="flex flex-col gap-3">
          <section
            aria-label="Iris"
            className="flex flex-col gap-3 rounded-xl border border-line bg-well p-4"
          >
            <div className="flex items-center gap-3.5">
              <Iris mood={stats && stats.streak >= 5 ? "impressed" : "smug"} size={72} />
              <span className="text-[15px] font-bold">Iris</span>
            </div>
            <p className="m-0 text-[15px] leading-[1.45]">{line}</p>
          </section>
          <div className="grid grid-cols-2 gap-2.5">
            <Stat label="Solved today" value={stats ? String(stats.solvedToday) : "–"} />
            <Stat label="Streak" value={stats ? String(stats.streak) : "–"} />
          </div>
        </aside>
      </main>
    </div>
  )
}

export function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-xl border border-line bg-well px-4 py-3">
      <span className="text-[13px] text-ink-faint">{label}</span>
      <span className="text-[26px] font-[750] tabular-nums [font-stretch:125%]">{value}</span>
    </div>
  )
}
