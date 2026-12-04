import * as Updates from "expo-updates"
import { closeConnection } from "@/data/library"

/**
 * OTA updates run in release builds only: development builds load code from Metro, and
 * `isEnabled` is false in Expo Go.
 */
export const updatesActive = Updates.isEnabled && !__DEV__

/**
 * Looks for a newer update on this build's channel and downloads it. It applies on the next
 * launch, or straight away with `restartApp()`. Returns whether one is now waiting.
 */
export async function fetchLatestUpdate(): Promise<boolean> {
  if (!updatesActive) return false
  const check = await Updates.checkForUpdateAsync()
  if (!check.isAvailable) return false
  const fetched = await Updates.fetchUpdateAsync()
  return fetched.isNew
}

/**
 * Restarts into the downloaded update. The Convex socket is closed first, so the restarted app
 * doesn't receive the old session's messages.
 */
export async function restartApp(): Promise<void> {
  await Promise.race([closeConnection(), new Promise((resolve) => setTimeout(resolve, 1500))])
  await Updates.reloadAsync()
}
