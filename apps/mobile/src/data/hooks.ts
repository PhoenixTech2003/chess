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

export const useSyncStatus = () => useValue(() => library.syncStatus())
