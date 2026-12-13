import { AUTO_NEXT_SECONDS, type Pace, type Side } from "@chess/core"
import type { BoardTheme, TimeControlId } from "@chess/game"
import { observable } from "@legendapp/state"
import { observablePersistSqlite } from "@legendapp/state/persist-plugins/expo-sqlite"
import { syncObservable } from "@legendapp/state/sync"
import Storage from "expo-sqlite/kv-store"

export type BoardStyle = "flat" | "classic" | "medieval"

export type Settings = {
  pace: Pace
  haptics: boolean
  showTargets: boolean
  boardStyle: BoardStyle
  boardSounds: boolean
  boardTheme: BoardTheme
  chessComUser: string | null
  /** Iris watches games and reacts to moves. */
  coach: boolean
  /** The last game's choices, so Play starts where you left off. */
  lastElo: number
  side: Side
  timeControl: TimeControlId
  /** Seconds a solved puzzle stays before the next one comes in; 0 waits for the person. */
  puzzleAutoNext: number
}

/** Phone settings: saved on the phone only. */
export const settings$ = observable<Settings>({
  pace: "natural",
  haptics: true,
  showTargets: true,
  boardStyle: "flat",
  boardSounds: true,
  boardTheme: "steel",
  chessComUser: null,
  coach: true,
  lastElo: 1500,
  side: "white",
  timeControl: "Untimed",
  puzzleAutoNext: AUTO_NEXT_SECONDS,
})

export const settingsSync = syncObservable(settings$, {
  persist: { name: "settings", plugin: observablePersistSqlite(Storage) },
})
