import { ConvexError } from "convex/values"
import type { QueryCtx } from "./_generated/server"

/** The signed-in WorkOS user's id. Every synced row belongs to one. */
export async function requireUser(ctx: Pick<QueryCtx, "auth">): Promise<string> {
  const identity = await ctx.auth.getUserIdentity()
  if (!identity) throw new ConvexError("Sign in to sync your games.")
  return identity.subject
}

/** A stored row as the apps see it: without Convex's own fields or the owner. */
export function toRow<T extends { _id: unknown; _creationTime: number; userId: string }>(
  doc: T,
): Omit<T, "_id" | "_creationTime" | "userId"> {
  const { _id, _creationTime, userId, ...row } = doc
  return row
}

/** Rows per page when a device catches up; games are a few KB each. */
export const PAGE = 200
