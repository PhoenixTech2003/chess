import { defineSchema, defineTable } from "convex/server"
import { v } from "convex/values"
import { attemptFields, gameFields, reviewFields } from "./model"

// Every synced row has an owner and, once stored, always a server time and a deleted flag.
const owned = { userId: v.string(), updatedAt: v.number(), deleted: v.boolean() }

export default defineSchema({
  games: defineTable({ ...gameFields, ...owned })
    .index("by_user_updated", ["userId", "updatedAt"])
    .index("by_user_id", ["userId", "id"])
    .index("by_user_source", ["userId", "sourceKey"]),
  reviews: defineTable({ ...reviewFields, ...owned })
    .index("by_user_updated", ["userId", "updatedAt"])
    .index("by_user_id", ["userId", "id"]),
  attempts: defineTable({ ...attemptFields, ...owned })
    .index("by_user_updated", ["userId", "updatedAt"])
    .index("by_user_id", ["userId", "id"]),
})
