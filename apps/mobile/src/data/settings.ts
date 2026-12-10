import { AUTO_NEXT_SECONDS, type Pace } from "@chess/core"
import type { BoardTheme } from "@chess/game"
import { observable } from "@legendapp/state"
import { observablePersistSqlite } from "@legendapp/state/persist-plugins/expo-sqlite"
import { syncObservable } from "@legendapp/state/sync"
import Storage from "expo-sqlite/kv-store"

export type Settings = {
  pace: Pace
  haptics: boolean
  showTargets: boolean
  boardTheme: BoardTheme
  chessComUser: string | null
  /** Iris watches games and reacts to moves. */
  coach: boolean
  /** The last game's choices, so Play starts where you left off. */
  lastElo: number
  /** Seconds a solved puzzle stays before the next one comes in; 0 waits for the person. */
  puzzleAutoNext: number
}

/** Phone settings: saved on the phone only. */
export const settings$ = observable<Settings>({
  pace: "natural",
  haptics: true,
  showTargets: true,
  boardTheme: "steel",
  chessComUser: null,
  coach: true,
  lastElo: 1500,
  puzzleAutoNext: AUTO_NEXT_SECONDS,
})

syncObservable(settings$, {
  persist: { name: "settings", plugin: observablePersistSqlite(Storage) },
})
