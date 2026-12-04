import { ConvexError, v } from "convex/values"
import { action, query } from "./_generated/server"
import { authKit } from "./auth"

/**
 * Sign-in for the apps' own screens: WorkOS emails a six-digit code (Magic Auth) and the code
 * buys an access token and a refresh token. These run without a session, so they only ever
 * talk to WorkOS and never touch the database.
 */

const userFields = (user: {
  id: string
  email: string
  firstName: string | null
  lastName: string | null
}) => ({
  id: user.id,
  email: user.email,
  name: [user.firstName, user.lastName].filter(Boolean).join(" ") || null,
})

/** Turns a WorkOS failure into something the sign-in screen can show. */
function readable(error: unknown, fallback: string): ConvexError<string> {
  const code =
    error && typeof error === "object" && "code" in error ? String(error.code) : undefined
  const status =
    error && typeof error === "object" && "status" in error ? Number(error.status) : undefined
  // OAuth-style WorkOS errors carry their code in `error` rather than `code`.
  const oauth =
    error && typeof error === "object" && "error" in error ? String(error.error) : undefined
  if (oauth === "authentication_method_not_allowed") {
    return new ConvexError(
      "Email codes are turned off for this app. In the WorkOS dashboard, turn on Magic Auth under Authentication → Methods.",
    )
  }
  if (status === 429) return new ConvexError("Too many tries. Wait a minute and try again.")
  if (code === "invalid_one_time_code" || code === "invalid_grant" || oauth === "invalid_grant")
    return new ConvexError("That code didn’t work. Check it, or send a new one.")
  if (code === "one_time_code_expired" || code === "expired_one_time_code")
    return new ConvexError("That code has expired. Send a new one.")
  console.error(fallback, error)
  return new ConvexError(fallback)
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const sendCode = action({
  args: { email: v.string() },
  handler: async (_ctx, { email }) => {
    const address = email.trim().toLowerCase()
    if (!EMAIL.test(address)) throw new ConvexError("Enter a valid email address.")
    try {
      await authKit.workos.userManagement.createMagicAuth({ email: address })
    } catch (error) {
      throw readable(error, "We couldn’t send a code just now. Try again.")
    }
    return null
  },
})

export const verifyCode = action({
  args: { email: v.string(), code: v.string() },
  handler: async (_ctx, { email, code }) => {
    try {
      const auth = await authKit.workos.userManagement.authenticateWithMagicAuth({
        email: email.trim().toLowerCase(),
        code: code.replace(/\s/g, ""),
      })
      return {
        accessToken: auth.accessToken,
        refreshToken: auth.refreshToken,
        user: userFields(auth.user),
      }
    } catch (error) {
      throw readable(error, "We couldn’t sign you in. Try again.")
    }
  },
})

/** Trades a refresh token for fresh tokens; WorkOS may rotate the refresh token too. */
export const refresh = action({
  args: { refreshToken: v.string() },
  handler: async (_ctx, { refreshToken }) => {
    try {
      const auth = await authKit.workos.userManagement.authenticateWithRefreshToken({
        refreshToken,
      })
      return {
        accessToken: auth.accessToken,
        refreshToken: auth.refreshToken,
        user: userFields(auth.user),
      }
    } catch (error) {
      // An expired or revoked session: the app signs out instead of retrying.
      const status =
        error && typeof error === "object" && "status" in error ? Number(error.status) : 0
      if (status >= 400 && status < 500) return null
      throw readable(error, "We couldn’t reach the sign-in service.")
    }
  },
})

/** Ends the WorkOS session behind an access token. */
export const signOut = action({
  args: { accessToken: v.string() },
  handler: async (_ctx, { accessToken }) => {
    const payload = accessToken.split(".")[1]
    if (!payload) return null
    try {
      const claims = JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/"))) as {
        sid?: string
      }
      if (claims.sid) await authKit.workos.userManagement.revokeSession({ sessionId: claims.sid })
    } catch (error) {
      console.warn("Couldn’t revoke the session", error)
    }
    return null
  },
})

/** The signed-in person, from the component's copy of WorkOS users (kept by the webhook). */
export const me = query({
  args: {},
  handler: async (ctx) => {
    const user = await authKit.getAuthUser(ctx)
    return user ? { id: user.id, email: user.email, name: user.name ?? null } : null
  },
})
