import type { Pace } from "@chess/core"
import { observable } from "@legendapp/state"
import { observablePersistSqlite } from "@legendapp/state/persist-plugins/expo-sqlite"
import { syncObservable } from "@legendapp/state/sync"
import Storage from "expo-sqlite/kv-store"

export type Settings = {
  pace: Pace
  haptics: boolean
  showTargets: boolean
  chessComUser: string | null
  /** The last game's choices, so Play starts where you left off. */
  lastElo: number
}

/** Phone settings: saved on the phone only. */
export const settings$ = observable<Settings>({
  pace: "natural",
  haptics: true,
  showTargets: true,
  chessComUser: null,
  lastElo: 1500,
})

syncObservable(settings$, {
  persist: { name: "settings", plugin: observablePersistSqlite(Storage) },
})
