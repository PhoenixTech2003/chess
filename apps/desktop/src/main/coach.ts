import { createCoach } from "@chess/node"
import { app } from "electron"
import { loadSecret, saveSecret, secretsEncrypted } from "./secrets"
import { loadSettings } from "./settings"

const KEY = "deepseek-key"
// The key, decrypted once; null until read.
let key: string | null = null

async function deepseekKey(): Promise<string> {
  if (key === null) key = (await loadSecret(KEY)) ?? ""
  return key || process.env.DEEPSEEK_API_KEY || ""
}

/** Saves the DeepSeek key encrypted, or forgets it. It never goes back to the renderer. */
export async function setDeepseekKey(value: string | null): Promise<void> {
  const trimmed = value?.trim() || null
  await saveSecret(KEY, trimmed)
  key = trimmed ?? ""
}

export async function deepseekKeyStatus() {
  return { saved: !!(await loadSecret(KEY)), encrypted: secretsEncrypted() }
}

const coach = createCoach({
  dataDir: app.getPath("userData"),
  settings: async () => ({ ...(await loadSettings()), deepseekApiKey: await deepseekKey() }),
})

export const analysePosition = coach.analyse
export const coachStatus = coach.status
export const speak = coach.speak
export const askCoach = coach.ask
export const shutdownCoach = coach.shutdown
