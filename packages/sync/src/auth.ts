import { api } from "@chess/backend/api"
import { observable } from "@legendapp/state"
import type { ConvexClient, ConvexHttpClient } from "convex/browser"

export type SessionUser = { id: string; email: string; name: string | null }

/** What the app keeps between launches: in the OS keychain on desktop, SecureStore on phones. */
export type StoredSession = { accessToken: string; refreshToken: string; user: SessionUser }

export type SessionStorage = {
  load(): Promise<StoredSession | null>
  save(session: StoredSession | null): Promise<void>
}

export type AuthState = {
  status: "loading" | "signedOut" | "signedIn"
  user: SessionUser | null
  /** Convex has accepted the token, so syncing can run. */
  connected: boolean
}

/** Seconds left on a JWT, or 0 when it can't be read. */
function secondsLeft(token: string): number {
  try {
    const part = token.split(".")[1] ?? ""
    const json = atob(part.replace(/-/g, "+").replace(/_/g, "/"))
    const { exp } = JSON.parse(json) as { exp?: number }
    return exp ? exp - Date.now() / 1000 : 0
  } catch {
    return 0
  }
}

/**
 * Sign-in with an emailed code, for the apps' own screens. Tokens come from Convex actions that
 * call WorkOS; the access token goes to Convex, and the refresh token renews it.
 *
 * `http` runs the sign-in actions: they must not go through `client`, which waits for a token
 * while it is fetching one.
 */
export function createAuth(options: {
  client: ConvexClient
  http: ConvexHttpClient
  storage: SessionStorage
}) {
  const { client, http, storage } = options
  const auth$ = observable<AuthState>({ status: "loading", user: null, connected: false })
  let session: StoredSession | null = null
  let renewing: Promise<string | null> | null = null
  let retry: ReturnType<typeof setTimeout> | undefined

  async function keep(next: StoredSession | null) {
    session = next
    await storage.save(next)
    auth$.assign({ status: next ? "signedIn" : "signedOut", user: next?.user ?? null })
    if (!next) auth$.connected.set(false)
  }

  function renew(): Promise<string | null> {
    const current = session
    if (!current) return Promise.resolve(null)
    renewing ??= http
      .action(api.session.refresh, { refreshToken: current.refreshToken })
      .then(async (next) => {
        // A revoked or expired session: sign out here too, keeping the games on this device.
        if (!next) {
          await keep(null)
          return null
        }
        await keep(next)
        return next.accessToken
      })
      .finally(() => {
        renewing = null
      })
    return renewing
  }

  const fetchToken = async ({ forceRefreshToken }: { forceRefreshToken: boolean }) => {
    if (!session) return null
    if (!forceRefreshToken && secondsLeft(session.accessToken) > 60) return session.accessToken
    try {
      return await renew()
    } catch {
      // Offline or WorkOS unreachable: try again shortly, still signed in.
      clearTimeout(retry)
      retry = setTimeout(connect, 30_000)
      return null
    }
  }

  function connect() {
    client.setAuth(fetchToken, (ok) => auth$.connected.set(ok))
  }

  void storage
    .load()
    .catch(() => null)
    .then(async (saved) => {
      await keep(saved)
      if (saved) connect()
    })

  return {
    auth$,
    /** Emails a six-digit code. */
    sendCode: (email: string) => http.action(api.session.sendCode, { email }),
    /** Signs in with the emailed code. */
    async verifyCode(email: string, code: string) {
      await keep(await http.action(api.session.verifyCode, { email, code }))
      connect()
    },
    async signOut() {
      const ending = session
      clearTimeout(retry)
      client.setAuth(async () => null)
      await keep(null)
      if (ending)
        await http.action(api.session.signOut, { accessToken: ending.accessToken }).catch(() => {})
    },
    /** Deletes the synced copy of everything and the account. This device keeps its games. */
    async deleteAccount() {
      await client.action(api.account.deleteAccount, {})
      clearTimeout(retry)
      client.setAuth(async () => null)
      await keep(null)
    },
  }
}

export type Auth = ReturnType<typeof createAuth>
