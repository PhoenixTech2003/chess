import type { GameRow } from "@chess/sync"
import { syncState } from "@legendapp/state"
import { useValue } from "@legendapp/state/react"
import { auth$, library } from "./library"

/** The person's games, newest first; null until the phone's copy has loaded. */
export function useGames(): GameRow[] | null {
  return useValue(() => (syncState(library.games$).isPersistLoaded.get() ? library.games() : null))
}

export const useGame = (id: string) => useValue(() => library.game(id))
export const useReview = (id: string) => useValue(() => library.review(id))
export const useAuth = () => useValue(auth$)
export const usePuzzleStats = () => useValue(() => library.puzzleStats())
export const useOwnPuzzles = () => useValue(() => library.ownPuzzles())

/** The person's daily streaks: games played and puzzles solved. */
export const useStreaks = () => useValue(() => library.streaks())

export const useSyncStatus = () => useValue(() => library.syncStatus())

/** Whether the phone's copy of the library has loaded, so "not found" means not found. */
export const useLibraryLoaded = () =>
  useValue(() => syncState(library.games$).isPersistLoaded.get())
