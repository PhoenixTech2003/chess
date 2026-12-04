import { readFile, rm, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { app, safeStorage } from "electron"

// The sign-in tokens, encrypted with the OS keychain when it's available.
const file = () => join(app.getPath("userData"), "session.bin")

export async function loadSession(): Promise<string | null> {
  try {
    const data = await readFile(file())
    return safeStorage.isEncryptionAvailable()
      ? safeStorage.decryptString(data)
      : data.toString("utf8")
  } catch {
    return null
  }
}

export async function saveSession(json: string | null): Promise<void> {
  if (json === null) {
    await rm(file(), { force: true })
    return
  }
  const data = safeStorage.isEncryptionAvailable()
    ? safeStorage.encryptString(json)
    : Buffer.from(json, "utf8")
  await writeFile(file(), data, { mode: 0o600 })
}
