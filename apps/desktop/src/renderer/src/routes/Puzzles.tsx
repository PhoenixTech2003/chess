import { DIFFICULTIES, PUZZLE_SECTIONS } from "@chess/core"
import { trackPieces } from "@chess/game"
import { Board, Iris } from "@chess/ui"
import { Link, useNavigate } from "@tanstack/react-router"
import { Field, FieldLabel } from "@ui-sdk/react/field"
import { Input } from "@ui-sdk/react/input"
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@ui-sdk/react/segmented-control"
import { Chess } from "chess.js"
import { useEffect, useMemo, useState } from "react"
import type { PuzzleDifficulty } from "../../../shared/api"
import { AppHeader } from "../components/AppHeader"
import { segmented, segmentedIndicator, segmentedItem } from "../components/styles"
import { useOwnPuzzles, usePuzzleStats } from "../data/hooks"

const DIFFICULTY_KEY = "puzzle-difficulty"
const sectionId = (title: string) => `puzzles-${title.toLowerCase().replace(/\W+/g, "-")}`

/** Choose what to practise, then start an endless run of puzzles. */
export function PuzzlesScreen() {
  const [difficulty, setDifficulty] = useState<PuzzleDifficulty>(() => {
    const saved = localStorage.getItem(DIFFICULTY_KEY)
    return DIFFICULTIES.find((item) => item.value === saved)?.value ?? "normal"
  })
  const stats = usePuzzleStats()
  const mistakes = useOwnPuzzles()
  const mine = mistakes.length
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
    <div className="flex h-screen overflow-hidden pt-(--header)">
      <AppHeader current="puzzles" />
      <main className="flex min-w-0 flex-1 flex-col px-10 pt-9 pb-6">
        <div className="mx-auto flex min-h-0 w-full max-w-[960px] flex-1 flex-col gap-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-col gap-1">
              <h1 className="m-0 text-[32px] font-[750] [font-stretch:112%]">Puzzles</h1>
              <p className="m-0 text-[15px] text-ink-faint">
                Pick a kind and they keep coming. Solve one and the next slides in.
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
            className="flex min-h-0 flex-col gap-4 overflow-y-auto pr-1 pb-1 [scrollbar-width:thin] [scrollbar-color:var(--color-line-strong)_transparent]"
          >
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
                className="flex shrink-0 scroll-mt-1 flex-col rounded-[18px] bg-panel px-5 pt-4 pb-1.5"
              >
                <h2
                  id={`${sectionId(section.title)}-title`}
                  className="m-0 pb-1.5 text-[15px] font-[650] text-ink-faint"
                >
                  {section.title}
                </h2>
                <div className="grid grid-cols-2 gap-x-8">
                  {section.kinds.map((kind) => (
                    <Link
                      key={kind.value}
                      to="/puzzles/play"
                      search={{ kind: kind.value, difficulty }}
                      className={row}
                    >
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="text-base font-bold">{kind.name}</span>
                        <span className="truncate text-sm text-ink-faint">{kind.about}</span>
                      </span>
                      <ChevronRight />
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
      </main>

      <aside
        aria-label="Iris and your form"
        className="flex w-[clamp(360px,34vw,440px)] shrink-0 flex-col gap-5 overflow-y-auto bg-panel px-7 pt-9 pb-6"
      >
        <section aria-label="Iris" className="flex items-center gap-4">
          <Iris mood={stats && stats.streak >= 5 ? "impressed" : "smug"} size={80} />
          <p className="m-0 flex-1 text-[17px] leading-[1.4] font-medium">{line}</p>
        </section>

        {showMine && (
          <Link
            to="/puzzles/play"
            search={{ kind: "mine", difficulty }}
            className="flex flex-col gap-4 rounded-[20px] bg-ground p-5 text-ink no-underline hover:bg-well"
          >
            <span aria-hidden="true" className="flex h-[116px] justify-center pt-1.5">
              {mistakes.slice(0, 3).map((puzzle, i, all) => (
                <span
                  key={puzzle.id}
                  className="-mx-2.5 block"
                  style={{
                    width: i === 1 || all.length === 1 ? 104 : 94,
                    zIndex: i === 1 ? 2 : 1,
                    transform: `rotate(${all.length === 1 ? 0 : (i - 1) * 8}deg) translateY(${i === 1 ? -4 : 6}px)`,
                  }}
                >
                  <MiniBoard fen={puzzle.startFen} />
                </span>
              ))}
            </span>
            <span className="flex flex-col gap-0.5">
              <span className="text-[17px] font-bold">
                {mine} {mine === 1 ? "mistake" : "mistakes"} from your games
              </span>
              <span className="text-sm text-ink-faint">
                Each one is a moment you had something better. Find it this time.
              </span>
            </span>
            <span className="flex min-h-12 items-center justify-center rounded-xl bg-brass text-base font-[800] text-on-brass">
              Fix them
            </span>
          </Link>
        )}

        <div className="mt-auto grid grid-cols-2 gap-2.5">
          <Stat label="Solved today" value={stats ? String(stats.solvedToday) : "–"} />
          <Stat label="Puzzle streak" value={stats ? String(stats.streak) : "–"} />
        </div>
      </aside>
    </div>
  )
}

const row =
  "flex min-h-[60px] items-center gap-3 border-t border-line py-2.5 text-ink no-underline hover:text-brass [&:nth-child(-n+2)]:border-t-0"

function ChevronRight() {
  return (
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
      className="shrink-0 text-ink-dim"
    >
      <path d="m9 6 6 6-6 6" />
    </svg>
  )
}

/** A small, still board from a FEN, for previews. */
function MiniBoard({ fen }: { fen: string }) {
  const pieces = useMemo(() => trackPieces(new Chess(fen)), [fen])
  return (
    <div inert className="overflow-hidden rounded-lg shadow-[0_10px_24px_-10px_rgb(5_8_14/0.9)]">
      <Board
        pieces={pieces}
        orientation={fen.split(" ")[1] === "b" ? "b" : "w"}
        label=""
        showCoordinates={false}
      />
    </div>
  )
}

export function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-xl bg-ground px-4 py-3">
      <span className="text-[13px] text-ink-faint">{label}</span>
      <span className="text-[26px] font-[750] tabular-nums [font-stretch:125%]">{value}</span>
    </div>
  )
}
