import { ConvexError } from "convex/values"

/** A message for people: a backend `ConvexError`'s own words, or a generic fallback. */
export function errorText(error: unknown, fallback = "Something went wrong. Try again."): string {
  if (error instanceof ConvexError && typeof error.data === "string") return error.data
  if (error instanceof Error && /fetch|network|offline|connect/i.test(error.message))
    return "You look to be offline. Check your connection and try again."
  return fallback
}
