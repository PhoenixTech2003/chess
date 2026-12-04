import { syncState, when } from "@legendapp/state"
import { library } from "./library"

const MOVED = "chess:games-db-moved"

/**
 * Earlier versions kept games in games.db; this copies them into the synced library, once.
 * Games already in the library are skipped, so running it twice adds nothing.
 */
export async function moveOldLibrary(): Promise<void> {
  if (localStorage.getItem(MOVED)) return
  await when(
    () =>
      syncState(library.games$).isPersistLoaded.get() &&
      syncState(library.attempts$).isPersistLoaded.get(),
  )
  const old = await window.api.games.legacy()
  library.addGames(old.games.map((entry) => entry.game))
  const ids = new Map(library.games().map((game) => [game.sourceKey, game.id]))
  for (const { game, review } of old.games) {
    const id = ids.get(game.sourceKey)
    if (id && review) library.saveReview(id, review)
  }
  library.addAttempts(old.attempts)
  localStorage.setItem(MOVED, String(Date.now()))
}
