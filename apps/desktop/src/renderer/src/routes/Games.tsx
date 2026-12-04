import type { GameRow } from "@chess/sync"
import { Iris } from "@chess/ui"
import { Link } from "@tanstack/react-router"
import { Button } from "@ui-sdk/react/button"
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@ui-sdk/react/dialog"
import { Field, FieldDescription, FieldLabel } from "@ui-sdk/react/field"
import { Input } from "@ui-sdk/react/input"
import { Radio, RadioGroup, RadioIndicator } from "@ui-sdk/react/radio"
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@ui-sdk/react/segmented-control"
import { Tabs, TabsList, TabsPanel, TabsTab } from "@ui-sdk/react/tabs"
import { Textarea } from "@ui-sdk/react/textarea"
import { toast } from "@ui-sdk/react/toast"
import { useMemo, useState } from "react"
import type { GameSource, ImportedGames, ImportResult, Progress } from "../../../shared/api"
import { SignInDialog } from "../components/Account"
import { AppHeader, navLink } from "../components/AppHeader"
import { secondaryButton, segmented, segmentedIndicator } from "../components/styles"
import { useAuth, useGames } from "../data/hooks"
import { auth, library } from "../data/library"
import { useSettings } from "../settings"

type GameSummary = GameRow

type Filter = "all" | GameSource | "waiting"

const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "here", label: "Played here" },
  { value: "pgn", label: "PGN" },
  { value: "chesscom", label: "chess.com" },
  { value: "waiting", label: "Not reviewed" },
]

const SOURCE_LABEL: Record<GameSource, string> = {
  here: "Played here",
  pgn: "PGN file",
  chesscom: "chess.com",
}

const brassButton =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] bg-brass px-[18px] text-[15px] font-bold text-on-brass no-underline hover:bg-brass-hi disabled:opacity-50"

// The filter labels vary in length, so each item sizes to its text and never wraps.
const filterItem =
  "relative z-1 min-h-11 whitespace-nowrap rounded-[7px] px-3.5 text-[15px] font-semibold text-ink-soft data-checked:text-on-brass"

export type Outcome = "Won" | "Lost" | "Drew" | null

/** How the game went for the person, when we know which side they played. */
export function outcomeFor(game: Pick<GameSummary, "player" | "result">): Outcome {
  if (game.result === "1/2-1/2") return "Drew"
  if (!game.player || game.result === "*") return null
  const whiteWon = game.result === "1-0"
  return whiteWon === (game.player === "w") ? "Won" : "Lost"
}

export const opponentOf = (game: Pick<GameSummary, "player" | "white" | "black">) =>
  game.player === "b"
    ? game.white
    : game.player === "w"
      ? game.black
      : `${game.white} vs ${game.black}`

export function formatDate(at: number): string {
  const day = new Date(at)
  const today = new Date()
  const days = Math.round(
    (new Date(today.toDateString()).getTime() - new Date(day.toDateString()).getTime()) /
      86_400_000,
  )
  if (days === 0) return "Today"
  if (days === 1) return "Yesterday"
  return day.toLocaleDateString("en", {
    month: "short",
    day: "numeric",
    year: day.getFullYear() === today.getFullYear() ? undefined : "numeric",
  })
}

const RESULT_CLASS: Record<NonNullable<Outcome>, string> = {
  Won: "bg-[#2e4a3b] text-[#9ed3b4]",
  Lost: "bg-[#4a2e2e] text-[#f0a097]",
  Drew: "bg-line-strong text-ink-soft",
}

export function GamesScreen() {
  const games = useGames()
  const [filter, setFilter] = useState<Filter>("all")
  const [query, setQuery] = useState("")

  const shown = useMemo(() => {
    const words = query.trim().toLowerCase()
    return (games ?? []).filter(
      (game) =>
        (filter === "all" ||
          game.source === filter ||
          (filter === "waiting" && game.accuracy === null)) &&
        (!words ||
          `${game.white} ${game.black} ${game.opening ?? ""}`.toLowerCase().includes(words)),
    )
  }, [games, filter, query])

  return (
    // The page fits the window: the table scrolls inside its frame, Iris stays put beside it.
    <div className="flex h-screen flex-col overflow-hidden">
      <AppHeader end={<MainNav current="games" />} />
      <main className="mx-auto grid min-h-0 w-full max-w-[1360px] flex-1 grid-cols-[minmax(0,1fr)_minmax(280px,380px)] gap-x-8 px-10 pt-8 pb-8">
        <div className="flex min-h-0 min-w-0 flex-col gap-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-col gap-1">
              <h1 className="m-0 text-[32px] font-[750] [font-stretch:112%]">Games</h1>
              <p className="m-0 text-[15px] text-ink-faint">{countText(games)}</p>
            </div>
            <ImportDialog />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <SegmentedControl
              aria-label="Which games"
              value={filter}
              onValueChange={(value) => value && setFilter(value as Filter)}
              className={`${segmented} shrink-0`}
            >
              <SegmentedControlIndicator className={segmentedIndicator} />
              {FILTERS.map((item) => (
                <SegmentedControlItem key={item.value} value={item.value} className={filterItem}>
                  {item.label}
                </SegmentedControlItem>
              ))}
            </SegmentedControl>
            <Input
              type="search"
              aria-label="Search games"
              placeholder="Opponent or opening"
              value={query}
              onChange={(event) => setQuery(event.currentTarget.value)}
              className="min-h-11 min-w-[180px] flex-[1_1_220px] rounded-[10px] border border-line-strong bg-sunk px-3.5 text-[15px] text-ink placeholder:text-ink-dim"
            />
          </div>

          {games && games.length === 0 ? (
            <EmptyLibrary />
          ) : (
            <GameTable games={shown} loading={!games} />
          )}
        </div>

        <aside
          aria-label="Iris and your form"
          className="-mr-2 flex min-h-0 min-w-0 flex-col gap-4 overflow-y-auto pr-2 [scrollbar-width:thin]"
        >
          <IrisCard games={games ?? []} />
          <ChessComCard />
          <SyncCard />
          <FormStats games={games ?? []} />
        </aside>
      </main>
    </div>
  )
}

export function MainNav({ current }: { current: "play" | "games" | "puzzles" }) {
  const active = "bg-well text-ink font-semibold"
  return (
    <>
      <Link
        to="/"
        className={`${navLink} ${current === "play" ? active : ""}`}
        aria-current={current === "play" ? "page" : undefined}
      >
        Play
      </Link>
      <Link
        to="/games"
        className={`${navLink} ${current === "games" ? active : ""}`}
        aria-current={current === "games" ? "page" : undefined}
      >
        Games
      </Link>
      <Link
        to="/puzzles"
        className={`${navLink} ${current === "puzzles" ? active : ""}`}
        aria-current={current === "puzzles" ? "page" : undefined}
      >
        Puzzles
      </Link>
      <Link to="/settings" className={navLink}>
        Settings
      </Link>
    </>
  )
}

function countText(games: GameSummary[] | null): string {
  if (!games) return "Loading your games…"
  if (!games.length) return "No games yet."
  const by = (source: GameSource) => games.filter((game) => game.source === source).length
  const parts = [
    [by("here"), "played here"],
    [by("pgn"), "from PGN files"],
    [by("chesscom"), "from chess.com"],
  ]
    .filter(([count]) => count)
    .map(([count, what]) => `${count} ${what}`)
  return `${games.length} game${games.length === 1 ? "" : "s"}: ${parts.join(", ")}`
}

function GameTable({ games, loading }: { games: GameSummary[]; loading: boolean }) {
  return (
    <div className="min-h-0 overflow-auto rounded-xl border border-line bg-well [scrollbar-width:thin]">
      <table className="w-full min-w-[720px] border-collapse text-[15px] tabular-nums">
        <thead>
          <tr className="sticky top-0 z-1 bg-well text-left text-[13px] text-ink-faint shadow-[0_1px_0_var(--color-line)]">
            <th scope="col" className="px-[18px] py-3 font-semibold">
              Opponent
            </th>
            <th scope="col" className="px-2.5 py-3 font-semibold">
              Result
            </th>
            <th scope="col" className="px-2.5 py-3 font-semibold">
              Your accuracy
            </th>
            <th scope="col" className="px-2.5 py-3 font-semibold">
              Opening
            </th>
            <th scope="col" className="px-2.5 py-3 font-semibold">
              From
            </th>
            <th scope="col" className="px-2.5 py-3 font-semibold">
              Date
            </th>
            <th scope="col" className="px-[18px] py-3">
              <span className="sr-only">Review</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {games.map((game) => {
            const outcome = outcomeFor(game)
            return (
              <tr key={game.id} className="border-t border-line first:border-t-0 hover:bg-panel">
                <td className="px-[18px] py-3">
                  <span className="flex flex-col">
                    <span className="font-[650]">{opponentOf(game)}</span>
                    {game.player && (
                      <span className="text-[13px] text-ink-faint">
                        You played {game.player === "w" ? "White" : "Black"}
                      </span>
                    )}
                  </span>
                </td>
                <td className="px-2.5 py-3">
                  {outcome ? (
                    <span
                      className={`inline-flex min-h-[26px] items-center rounded-full px-2.5 text-[13px] font-bold ${RESULT_CLASS[outcome]}`}
                    >
                      {outcome}
                    </span>
                  ) : (
                    <span className="text-ink-soft">
                      {game.result === "*" ? "Unfinished" : game.result}
                    </span>
                  )}
                </td>
                <td className="px-2.5 py-3">
                  {game.accuracy === null ? (
                    <span className="text-ink-faint">Not reviewed yet</span>
                  ) : (
                    <span className="flex items-center gap-2.5">
                      <span className="w-9 font-bold">{Math.round(game.accuracy)}%</span>
                      <span
                        aria-hidden="true"
                        className="h-1.5 w-16 overflow-hidden rounded-[3px] bg-line-strong"
                      >
                        <span
                          className="block h-full bg-brass"
                          style={{ width: `${game.accuracy}%` }}
                        />
                      </span>
                    </span>
                  )}
                </td>
                <td className="px-2.5 py-3 text-ink-soft">{game.opening ?? "–"}</td>
                <td className="px-2.5 py-3 text-ink-faint">{SOURCE_LABEL[game.source]}</td>
                <td className="px-2.5 py-3 text-ink-faint">{formatDate(game.playedAt)}</td>
                <td className="px-[18px] py-2 text-right">
                  <Link
                    to="/games/$gameId"
                    params={{ gameId: game.id }}
                    className="inline-flex min-h-10 items-center rounded-lg border border-line-strong px-3.5 text-sm font-[650] text-ink no-underline hover:bg-hover"
                  >
                    {game.accuracy === null ? "Review" : "Open"}
                  </Link>
                </td>
              </tr>
            )
          })}
          {!loading && games.length === 0 && (
            <tr>
              <td colSpan={7} className="px-[18px] py-8 text-center text-ink-faint">
                No games match.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}

function EmptyLibrary() {
  return (
    <div className="flex flex-col items-start gap-4 rounded-xl border border-dashed border-line-strong p-8">
      <p className="m-0 max-w-[52ch] text-[17px] leading-normal text-ink-soft">
        Games you finish here are saved automatically. Bring in older ones from a PGN file or your
        chess.com account, and Iris will go through them with you.
      </p>
      <div className="flex flex-wrap gap-2.5">
        <Link to="/" className={brassButton}>
          Play a game
        </Link>
        <ImportDialog label="Import games" quiet />
      </div>
    </div>
  )
}

function IrisCard({ games }: { games: GameSummary[] }) {
  const waiting = games.filter((game) => game.accuracy === null)
  // The newest game the person lost is the one worth looking at first.
  const next = waiting.find((game) => outcomeFor(game) === "Lost") ?? waiting[0]
  const line = !games.length
    ? "Nothing to look at yet. Go play something, I’ll be here."
    : next
      ? waiting.length === 1
        ? "One game you haven’t looked at. Want to go through it?"
        : `Okay, ${waiting.length} games you haven’t looked at. Want to start with the one that hurt?`
      : "You’ve looked at everything. Honestly? Impressive."
  return (
    <section
      aria-label="Iris"
      className="flex flex-col gap-3 rounded-xl border border-line bg-well p-4"
    >
      <div className="flex items-center gap-3.5">
        <Iris mood={next ? "smug" : "neutral"} size={72} />
        <div className="flex flex-col gap-0.5">
          <span className="text-[15px] font-bold">Iris</span>
          <span className="text-[13px] text-ink-faint">
            {waiting.length
              ? `${waiting.length} game${waiting.length === 1 ? "" : "s"} waiting for you`
              : "All caught up"}
          </span>
        </div>
      </div>
      <p className="m-0 text-[15px] leading-[1.45]">{line}</p>
      {next && (
        <Link
          to="/games/$gameId"
          params={{ gameId: next.id }}
          className="flex min-h-11 items-center justify-center rounded-[10px] bg-hover text-[15px] font-[650] text-ink no-underline hover:bg-line-strong"
        >
          Review with Iris
        </Link>
      )}
    </section>
  )
}

/** Offers sync to people who aren't signed in; hidden when the app has no Convex deployment. */
function SyncCard() {
  const { status } = useAuth()
  if (!auth || status !== "signedOut") return null
  return (
    <section
      aria-labelledby="sync-account-title"
      className="flex flex-col gap-3 rounded-xl bg-panel p-4"
    >
      <h2 id="sync-account-title" className="m-0 text-[15px] font-[650]">
        Your games on every device
      </h2>
      <p className="m-0 text-sm leading-[1.45] text-ink-soft">
        Sign in with your email and your games, reviews and puzzles follow you to your phone.
      </p>
      <SignInDialog label="Sign in to sync" quiet />
    </section>
  )
}

function ChessComCard() {
  const { settings } = useSettings()
  const [busy, setBusy] = useState(false)
  if (!settings.chessComUser) return null

  async function sync() {
    setBusy(true)
    try {
      // Two months, so games from the end of last month aren't missed on the 1st.
      const read = await window.api.games.fromChessCom(settings.chessComUser, 2, () => undefined)
      const { added } = library.addGames(read.games)
      toast(
        added.length ? `${added.length} new game${added.length === 1 ? "" : "s"}` : "No new games",
      )
    } catch (error) {
      toast("Couldn’t sync", {
        description: error instanceof Error ? error.message : String(error),
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <section aria-labelledby="sync-title" className="flex flex-col gap-3 rounded-xl bg-panel p-4">
      <h2 id="sync-title" className="m-0 text-[15px] font-[650]">
        chess.com
      </h2>
      <p className="m-0 text-sm leading-[1.45] text-ink-soft">
        Linked to {settings.chessComUser}. Sync brings in the games you’ve played since.
      </p>
      <Button className={secondaryButton} onClick={sync} disabled={busy}>
        <SyncIcon />
        {busy ? "Syncing…" : "Sync now"}
      </Button>
    </section>
  )
}

function FormStats({ games }: { games: GameSummary[] }) {
  const reviewed = games.filter((game) => game.accuracy !== null)
  if (!reviewed.length) return null
  const average = reviewed.reduce((sum, game) => sum + (game.accuracy ?? 0), 0) / reviewed.length
  const wins = games.filter((game) => outcomeFor(game) === "Won").length
  const decided = games.filter((game) => outcomeFor(game) !== null).length
  return (
    <section aria-label="Your form" className="grid grid-cols-2 gap-2.5">
      <Stat label="Average accuracy" value={`${Math.round(average)}%`} />
      <Stat label="Games won" value={decided ? `${Math.round((wins / decided) * 100)}%` : "–"} />
    </section>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-xl border border-line bg-well px-4 py-3.5">
      <span className="text-[13px] text-ink-faint">{label}</span>
      <span className="text-[28px] font-[750] tabular-nums [font-stretch:125%]">{value}</span>
    </div>
  )
}

function ImportDialog({
  label = "Import games",
  quiet = false,
}: {
  label?: string
  quiet?: boolean
}) {
  const { settings, update } = useSettings()
  const [open, setOpen] = useState(false)
  const [pgn, setPgn] = useState("")
  const [user, setUser] = useState(settings.chessComUser)
  const [range, setRange] = useState("3")
  const [progress, setProgress] = useState<Progress | null>(null)
  const [error, setError] = useState<string | null>(null)

  function finish(result: ImportResult | null) {
    if (!result) return
    const skipped = result.skipped
      ? `, ${result.skipped} skipped (already saved, or not standard chess)`
      : ""
    toast(`${result.added} game${result.added === 1 ? "" : "s"} imported${skipped}`)
    setOpen(false)
    setPgn("")
  }

  async function run(job: () => Promise<ImportedGames | null>) {
    setError(null)
    setProgress({ done: 0, total: 0 })
    try {
      const read = await job()
      if (!read) return finish(null)
      const { added, skipped } = library.addGames(read.games)
      finish({ added: added.length, skipped: skipped + read.skipped })
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, "")
          : String(failure),
      )
    } finally {
      setProgress(null)
    }
  }

  const busy = progress !== null

  return (
    <Dialog open={open} onOpenChange={(next) => !busy && setOpen(next)}>
      <DialogTrigger className={quiet ? secondaryButton : brassButton}>
        <PlusIcon />
        {label}
      </DialogTrigger>
      <DialogBackdrop className="popup fixed inset-0 bg-[rgb(10_13_20/0.72)]" />
      <DialogContent className="popup fixed top-1/2 left-1/2 m-0 flex w-[560px] max-w-[calc(100vw-48px)] -translate-1/2 flex-col gap-5 rounded-2xl border border-line-strong bg-panel p-7 text-ink shadow-2xl">
        <div className="flex items-center justify-between gap-4">
          <DialogTitle className="m-0 text-[22px] font-[750]">Import games</DialogTitle>
          <DialogClose
            aria-label="Close"
            disabled={busy}
            className="flex size-11 items-center justify-center rounded-[10px] text-ink-muted hover:bg-hover"
          >
            <CloseIcon />
          </DialogClose>
        </div>

        <Tabs
          defaultValue={settings.chessComUser ? "chesscom" : "pgn"}
          className="flex flex-col gap-5"
        >
          <TabsList
            aria-label="Import from"
            className="grid grid-cols-2 gap-1 rounded-xl bg-ground p-1"
          >
            {(["pgn", "chesscom"] as const).map((value) => (
              <TabsTab
                key={value}
                value={value}
                className="min-h-11 rounded-lg text-[15px] font-semibold text-ink-muted hover:text-ink data-selected:bg-line-strong data-selected:text-ink"
              >
                {value === "pgn" ? "PGN" : "chess.com"}
              </TabsTab>
            ))}
          </TabsList>

          <TabsPanel value="pgn" className="flex flex-col gap-3.5">
            <Field className="flex flex-col gap-2">
              <FieldLabel className="text-[15px] font-semibold">Paste PGN</FieldLabel>
              <Textarea
                rows={7}
                value={pgn}
                onChange={(event) => setPgn(event.currentTarget.value)}
                placeholder={'[White "You"]\n[Black "A friend"]\n\n1. e4 e5 2. Nf3 …'}
                spellCheck={false}
                className="w-full resize-none rounded-[10px] border border-line-strong bg-sunk px-3.5 py-3 font-mono text-sm leading-normal text-ink-soft placeholder:text-ink-dim"
              />
              <FieldDescription className="text-sm text-ink-faint">
                A PGN with many games imports them all. Games from a set-up position are skipped.
              </FieldDescription>
            </Field>
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                className={secondaryButton}
                disabled={busy}
                onClick={() => run(() => window.api.games.pickPgnFiles())}
              >
                <FileIcon />
                Choose a .pgn file
              </Button>
              <Button
                className={brassButton}
                disabled={busy || !pgn.trim()}
                onClick={() => run(() => window.api.games.parsePgn(pgn))}
              >
                Import
              </Button>
            </div>
          </TabsPanel>

          <TabsPanel value="chesscom" className="flex flex-col gap-4">
            <Field className="flex flex-col gap-2">
              <FieldLabel className="text-[15px] font-semibold">Your chess.com username</FieldLabel>
              <Input
                value={user}
                onChange={(event) => setUser(event.currentTarget.value)}
                spellCheck={false}
                autoComplete="off"
                className="min-h-12 rounded-[10px] border border-line-strong bg-sunk px-3.5 text-base text-ink"
              />
              <FieldDescription className="text-sm text-ink-faint">
                Public games only. No password, and nothing is posted to your account.
              </FieldDescription>
            </Field>
            <Field className="flex flex-col gap-2">
              <FieldLabel className="text-[15px] font-semibold">Which games</FieldLabel>
              <RadioGroup
                value={range}
                onValueChange={(value) => value && setRange(value)}
                className="flex flex-col gap-2"
              >
                {[
                  ["1", "This month"],
                  ["3", "Last 3 months"],
                  ["all", "Everything"],
                ].map(([value, text]) => (
                  <label
                    key={value}
                    className="flex min-h-11 cursor-pointer items-center gap-3 rounded-[10px] border border-line bg-well px-3.5 has-data-checked:border-brass"
                  >
                    <Radio
                      value={value as string}
                      className="flex size-[18px] items-center justify-center rounded-full border-2 border-ink-faint data-checked:border-brass"
                    >
                      <RadioIndicator className="size-2 rounded-full bg-brass" />
                    </Radio>
                    {text}
                  </label>
                ))}
              </RadioGroup>
            </Field>
            <div className="flex justify-end">
              <Button
                className={brassButton}
                disabled={busy || !user.trim()}
                onClick={() =>
                  run(async () => {
                    const read = await window.api.games.fromChessCom(
                      user,
                      range === "all" ? null : Number(range),
                      setProgress,
                    )
                    await update({ chessComUser: user.trim() })
                    return read
                  })
                }
              >
                Import games
              </Button>
            </div>
          </TabsPanel>
        </Tabs>

        {progress && (
          <div role="status" className="flex flex-col gap-2 rounded-[10px] bg-ground p-3.5">
            <div className="flex justify-between text-sm">
              <span>{progress.label ? `Importing ${progress.label}` : "Importing…"}</span>
              {progress.total > 0 && (
                <span className="text-ink-faint tabular-nums">
                  {progress.done} of {progress.total} months
                </span>
              )}
            </div>
            <span aria-hidden="true" className="h-1.5 overflow-hidden rounded-[3px] bg-line-strong">
              <span
                className="block h-full bg-brass transition-[width]"
                style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 8}%` }}
              />
            </span>
            <span className="text-[13px] text-ink-faint">Games you already have are skipped.</span>
          </div>
        )}
        {error && (
          <p role="alert" className="m-0 text-[15px] text-[#f0a097]">
            {error}
          </p>
        )}
      </DialogContent>
    </Dialog>
  )
}

const iconProps = {
  width: 18,
  height: 18,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
}

const PlusIcon = () => (
  <svg aria-hidden="true" {...iconProps} strokeWidth={2.2}>
    <path d="M12 5v14M5 12h14" />
  </svg>
)
const CloseIcon = () => (
  <svg aria-hidden="true" {...iconProps} width={20} height={20}>
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
)
const FileIcon = () => (
  <svg aria-hidden="true" {...iconProps}>
    <path d="M14 3H6v18h12V7z" />
    <path d="M14 3v4h4" />
  </svg>
)
const SyncIcon = () => (
  <svg aria-hidden="true" {...iconProps}>
    <path d="M20 11a8 8 0 0 0-14.6-4.5L4 8" />
    <path d="M4 4v4h4" />
    <path d="M4 13a8 8 0 0 0 14.6 4.5L20 16" />
    <path d="M20 20v-4h-4" />
  </svg>
)
