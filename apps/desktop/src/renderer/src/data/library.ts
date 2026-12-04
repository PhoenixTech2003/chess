import {
  type AuthState,
  createAuth,
  createLibrary,
  type SessionStorage,
  type StoredSession,
} from "@chess/sync"
import { type Observable, observable } from "@legendapp/state"
import { observablePersistIndexedDB } from "@legendapp/state/persist-plugins/indexeddb"
import { ConvexClient, ConvexHttpClient } from "convex/browser"

/** The Convex deployment to sync with; without one the app keeps everything on this computer. */
const convexUrl: string | undefined = import.meta.env.VITE_CONVEX_URL

const storage: SessionStorage = {
  async load() {
    const json = await window.api.session.load()
    return json ? (JSON.parse(json) as StoredSession) : null
  },
  save: (session) => window.api.session.save(session ? JSON.stringify(session) : null),
}

const client = convexUrl ? new ConvexClient(convexUrl, { unsavedChangesWarning: false }) : null

/** Signing in, when sync is set up. */
export const auth =
  client && convexUrl
    ? createAuth({ client, http: new ConvexHttpClient(convexUrl), storage })
    : null

export const auth$: Observable<AuthState> =
  auth?.auth$ ?? observable<AuthState>({ status: "signedOut", user: null, connected: false })

const plugin = observablePersistIndexedDB({
  databaseName: "chess",
  version: 1,
  tableNames: ["games", "attempts", "reviews"],
})

/** The games, reviews and puzzle attempts, saved in IndexedDB and synced when signed in. */
export const library = createLibrary({
  client,
  auth$,
  newId: () => crypto.randomUUID(),
  persist: {
    games: { name: "games", plugin },
    attempts: { name: "attempts", plugin },
    review: (gameId) => ({ name: "reviews", plugin, indexedDB: { itemID: gameId } }),
  },
})
