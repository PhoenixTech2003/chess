import { paginationOptsValidator } from "convex/server"
import { v } from "convex/values"
import { mutation, query } from "./_generated/server"
import { requireUser, toRow } from "./lib"
import { gameFields } from "./model"

/** Games changed since `since` (deleted ones too), oldest change first. */
export const since = query({
  args: { since: v.number(), paginationOpts: paginationOptsValidator },
  handler: async (ctx, { since, paginationOpts }) => {
    const userId = await requireUser(ctx)
    const page = await ctx.db
      .query("games")
      .withIndex("by_user_updated", (q) => q.eq("userId", userId).gte("updatedAt", since))
      .paginate(paginationOpts)
    return { ...page, page: page.page.map(toRow) }
  },
})

export const upsert = mutation({
  args: gameFields,
  handler: async (ctx, game) => {
    const userId = await requireUser(ctx)
    const existing = await ctx.db
      .query("games")
      .withIndex("by_user_id", (q) => q.eq("userId", userId).eq("id", game.id))
      .unique()
    // Two devices can import the same game while offline; the second copy is dropped.
    const twin = existing
      ? null
      : await ctx.db
          .query("games")
          .withIndex("by_user_source", (q) =>
            q.eq("userId", userId).eq("sourceKey", game.sourceKey),
          )
          .filter((q) => q.eq(q.field("deleted"), false))
          .first()
    const doc = {
      ...game,
      userId,
      updatedAt: Date.now(),
      deleted: (game.deleted ?? false) || twin !== null,
    }
    if (existing) await ctx.db.replace(existing._id, doc)
    else await ctx.db.insert("games", doc)
    return { id: doc.id, updatedAt: doc.updatedAt, deleted: doc.deleted }
  },
})
