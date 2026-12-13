import type { GameSetup, Side } from "@chess/core"
import { DIFFICULTIES, PUZZLE_KINDS, type PuzzleKind } from "@chess/core"
import { clampElo, openingPosition, TIME_CONTROLS } from "@chess/game"
import {
  createHashHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
} from "@tanstack/react-router"
import { Toast, ToastClose, ToastDescription, ToastRegion, ToastTitle } from "@ui-sdk/react/toast"
import { MotionConfig } from "motion/react"
import type { PuzzleDifficulty } from "../../shared/api"
import { moveOldLibrary } from "./data/migrate"
import { GameScreen } from "./routes/Game"
import { GamesScreen } from "./routes/Games"
import { HomeScreen } from "./routes/Home"
import { PuzzleRunScreen } from "./routes/PuzzleRun"
import { PuzzlesScreen } from "./routes/Puzzles"
import { ReviewScreen } from "./routes/Review"
import { SettingsScreen } from "./routes/Settings"
import { SettingsProvider } from "./settings"

export type { GameSetup, Side }

const SIDES: readonly Side[] = ["white", "random", "black"]

function validateGameSearch(search: Record<string, unknown>): GameSetup {
  const side = SIDES.find((value) => value === search.side) ?? "white"
  const time = TIME_CONTROLS.find((value) => value === search.time) ?? "10+0"
  return {
    opening:
      typeof search.opening === "string" &&
      openingPosition(search.opening)?.chess.isGameOver() === false
        ? search.opening
        : "",
    elo: clampElo(Number(search.elo) || 1900),
    side,
    time,
    game: Number(search.game) || 0,
  }
}

void moveOldLibrary().catch((error: unknown) => console.error("Couldn’t move games.db", error))

const rootRoute = createRootRoute({
  component: () => (
    <MotionConfig reducedMotion="user">
      <SettingsProvider>
        <Outlet />
      </SettingsProvider>
      <ToastRegion className="fixed right-6 bottom-6 z-50 flex w-[360px] flex-col gap-2">
        {() => (
          <Toast className="popup flex items-start justify-between gap-3 rounded-xl border border-line-strong bg-panel p-4 text-ink shadow-2xl">
            <div className="flex flex-col gap-1">
              <ToastTitle className="text-[15px] font-semibold" />
              <ToastDescription className="text-sm text-ink-faint" />
            </div>
            <ToastClose className="min-h-8 rounded-md px-2 text-sm text-ink-muted hover:bg-hover">
              Dismiss
            </ToastClose>
          </Toast>
        )}
      </ToastRegion>
    </MotionConfig>
  ),
})

const homeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  validateSearch: (search: Record<string, unknown>): { practice?: string } =>
    typeof search.practice === "string" && openingPosition(search.practice)
      ? { practice: search.practice }
      : {},
  component: function HomeRoute() {
    const { practice } = homeRoute.useSearch()
    return <HomeScreen key={practice} practice={practice} />
  },
})

const gameRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/game",
  validateSearch: validateGameSearch,
  component: function GameRoute() {
    const setup = gameRoute.useSearch()
    return (
      <GameScreen
        key={`${setup.game}-${setup.elo}-${setup.side}-${setup.time}-${setup.opening}`}
        setup={setup}
      />
    )
  },
})

const settingsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/settings",
  component: SettingsScreen,
})

const gamesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/games",
  component: GamesScreen,
})

const reviewRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/games/$gameId",
  component: function ReviewRoute() {
    const { gameId } = reviewRoute.useParams()
    return <ReviewScreen key={gameId} gameId={gameId} />
  },
})

const puzzlesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/puzzles",
  component: PuzzlesScreen,
})

const puzzleRunRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/puzzles/play",
  validateSearch: (
    search: Record<string, unknown>,
  ): { kind: PuzzleKind; difficulty: PuzzleDifficulty } => ({
    kind:
      search.kind === "mine"
        ? "mine"
        : (PUZZLE_KINDS.find((item) => item.value === search.kind)?.value ?? "mix"),
    difficulty: DIFFICULTIES.find((item) => item.value === search.difficulty)?.value ?? "normal",
  }),
  component: function PuzzleRunRoute() {
    const { kind, difficulty } = puzzleRunRoute.useSearch()
    return <PuzzleRunScreen key={`${kind}-${difficulty}`} kind={kind} difficulty={difficulty} />
  },
})

const routeTree = rootRoute.addChildren([
  homeRoute,
  gameRoute,
  gamesRoute,
  reviewRoute,
  puzzlesRoute,
  puzzleRunRoute,
  settingsRoute,
])

export const router = createRouter({ routeTree, history: createHashHistory() })

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router
  }
}
