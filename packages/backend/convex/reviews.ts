import { v } from "convex/values"
import { mutation, query } from "./_generated/server"
import { requireUser, toRow } from "./lib"
import { reviewFields } from "./model"

/** One game's review; reviews load one at a time, when a game is opened. */
export const get = query({
  args: { id: v.string() },
  handler: async (ctx, { id }) => {
    const userId = await requireUser(ctx)
    const doc = await ctx.db
      .query("reviews")
      .withIndex("by_user_id", (q) => q.eq("userId", userId).eq("id", id))
      .unique()
    return doc && !doc.deleted ? toRow(doc) : null
  },
})

export const upsert = mutation({
  args: reviewFields,
  handler: async (ctx, review) => {
    const userId = await requireUser(ctx)
    const existing = await ctx.db
      .query("reviews")
      .withIndex("by_user_id", (q) => q.eq("userId", userId).eq("id", review.id))
      .unique()
    const doc = { ...review, userId, updatedAt: Date.now(), deleted: review.deleted ?? false }
    if (existing) await ctx.db.replace(existing._id, doc)
    else await ctx.db.insert("reviews", doc)
    return { id: doc.id, updatedAt: doc.updatedAt }
  },
})
