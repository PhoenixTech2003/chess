import { paginationOptsValidator } from "convex/server"
import { v } from "convex/values"
import { mutation, query } from "./_generated/server"
import { requireUser, toRow } from "./lib"
import { attemptFields } from "./model"

/** Puzzle attempts changed since `since`, oldest change first. */
export const since = query({
  args: { since: v.number(), paginationOpts: paginationOptsValidator },
  handler: async (ctx, { since, paginationOpts }) => {
    const userId = await requireUser(ctx)
    const page = await ctx.db
      .query("attempts")
      .withIndex("by_user_updated", (q) => q.eq("userId", userId).gte("updatedAt", since))
      .paginate(paginationOpts)
    return { ...page, page: page.page.map(toRow) }
  },
})

export const upsert = mutation({
  args: attemptFields,
  handler: async (ctx, attempt) => {
    const userId = await requireUser(ctx)
    const existing = await ctx.db
      .query("attempts")
      .withIndex("by_user_id", (q) => q.eq("userId", userId).eq("id", attempt.id))
      .unique()
    const doc = { ...attempt, userId, updatedAt: Date.now(), deleted: attempt.deleted ?? false }
    if (existing) await ctx.db.replace(existing._id, doc)
    else await ctx.db.insert("attempts", doc)
    return { id: doc.id, updatedAt: doc.updatedAt }
  },
})
