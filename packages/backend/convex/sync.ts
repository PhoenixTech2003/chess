import type { QueryCtx } from "./_generated/server"
import { query } from "./_generated/server"

async function latest(ctx: QueryCtx, userId: string, table: "games" | "attempts") {
  const doc = await ctx.db
    .query(table)
    .withIndex("by_user_updated", (q) => q.eq("userId", userId))
    .order("desc")
    .first()
  return doc?.updatedAt ?? 0
}

/**
 * When each synced list last changed. Devices subscribe to this tiny query and fetch the
 * changed rows when it moves, instead of subscribing to whole tables.
 */
export const version = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity()
    if (!identity) return null
    const userId = identity.subject
    return {
      games: await latest(ctx, userId, "games"),
      attempts: await latest(ctx, userId, "attempts"),
    }
  },
})
