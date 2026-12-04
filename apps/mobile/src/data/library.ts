import {
  type AuthState,
  createAuth,
  createLibrary,
  type SessionStorage,
  type StoredSession,
} from "@chess/sync"
import { type Observable, observable } from "@legendapp/state"
import { observablePersistSqlite } from "@legendapp/state/persist-plugins/expo-sqlite"
import { ConvexClient, ConvexHttpClient } from "convex/browser"
import { randomUUID } from "expo-crypto"
import * as SecureStore from "expo-secure-store"
import Storage from "expo-sqlite/kv-store"

/** The Convex deployment to sync with; without one everything stays on the phone. */
const convexUrl = process.env.EXPO_PUBLIC_CONVEX_URL

const SESSION_KEY = "session"

// SecureStore keeps the tokens in the Keychain on iOS and the Keystore on Android.
const storage: SessionStorage = {
  async load() {
    const json = await SecureStore.getItemAsync(SESSION_KEY)
    return json ? (JSON.parse(json) as StoredSession) : null
  },
  async save(session) {
    if (session) await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(session))
    else await SecureStore.deleteItemAsync(SESSION_KEY)
  },
}

const client = convexUrl ? new ConvexClient(convexUrl, { unsavedChangesWarning: false }) : null

/** Closes the connection to Convex, before restarting into an update. */
export const closeConnection = () => client?.close() ?? Promise.resolve()

/** Signing in, when sync is set up. */
export const auth =
  client && convexUrl
    ? createAuth({ client, http: new ConvexHttpClient(convexUrl), storage })
    : null

export const auth$: Observable<AuthState> =
  auth?.auth$ ?? observable<AuthState>({ status: "signedOut", user: null, connected: false })

const plugin = observablePersistSqlite(Storage)

/** The games, reviews and puzzle attempts, saved in SQLite and synced when signed in. */
export const library = createLibrary({
  client,
  auth$,
  newId: randomUUID,
  persist: {
    games: { name: "games", plugin },
    attempts: { name: "attempts", plugin },
    review: (gameId) => ({ name: `review-${gameId}`, plugin }),
  },
})
