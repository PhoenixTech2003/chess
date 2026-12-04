import { readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { app } from "electron"
import { DEFAULT_SETTINGS, IRIS_VOICES, type Settings } from "../shared/api"

const file = () => join(app.getPath("userData"), "settings.json")
let cache: Settings | null = null

export async function loadSettings(): Promise<Settings> {
  if (cache) return cache
  try {
    const saved: Settings = { ...DEFAULT_SETTINGS, ...JSON.parse(await readFile(file(), "utf8")) }
    // Voices from earlier versions (Pocket TTS) are gone; fall back to the default one.
    if (!IRIS_VOICES.includes(saved.coachVoiceName)) {
      saved.coachVoiceName = DEFAULT_SETTINGS.coachVoiceName
    }
    cache = saved
  } catch {
    cache = { ...DEFAULT_SETTINGS }
  }
  return cache as Settings
}

export async function saveSettings(patch: Partial<Settings>): Promise<Settings> {
  const next = { ...(await loadSettings()), ...patch }
  cache = next
  await writeFile(file(), JSON.stringify(next, null, 2))
  return next
}
