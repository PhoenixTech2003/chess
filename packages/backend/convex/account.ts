import { internal } from "./_generated/api"
import { action, internalMutation } from "./_generated/server"
import { authKit } from "./auth"
import { requireUser } from "./lib"

export const deleteData = internalMutation({
  handler: async (ctx) => {
    const userId = await requireUser(ctx)
    for (const table of ["games", "reviews", "attempts"] as const) {
      const docs = await ctx.db
        .query(table)
        .withIndex("by_user_updated", (q) => q.eq("userId", userId))
        .collect()
      for (const doc of docs) await ctx.db.delete(doc._id)
    }
  },
})

/** Deletes the person's synced games and their WorkOS account. Devices keep local copies. */
export const deleteAccount = action({
  args: {},
  handler: async (ctx) => {
    const userId = await requireUser(ctx)
    await ctx.runMutation(internal.account.deleteData)
    await authKit.workos.userManagement.deleteUser(userId)
    return null
  },
})
