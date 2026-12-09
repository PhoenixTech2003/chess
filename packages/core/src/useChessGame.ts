import { useEffect, useState, useSyncExternalStore } from "react"
import { createChessGame, type GameEngine, type GameSetup, type Pace } from "./chess-game"

export type { GameEngine, GameSetup, Pace, Side } from "./chess-game"

/** A game against Stockfish for React: `createChessGame`, redrawn when it changes. */
export function useChessGame(setup: GameSetup, pace: Pace, engine: GameEngine) {
  const [game] = useState(() => createChessGame(setup, pace, engine))
  useEffect(() => game.start(), [game])
  useEffect(() => game.setPace(pace), [game, pace])
  useSyncExternalStore(game.subscribe, game.version)
  return game.view()
}
