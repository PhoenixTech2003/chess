import { readFile, rm, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { app, safeStorage } from "electron"

// Secrets (the sign-in tokens, the DeepSeek key) live in their own files in userData, encrypted
// with the OS keychain when it's available, and never in settings.json.
const file = (name: string) => join(app.getPath("userData"), `${name}.bin`)

export async function loadSecret(name: string): Promise<string | null> {
  try {
    const data = await readFile(file(name))
    return safeStorage.isEncryptionAvailable()
      ? safeStorage.decryptString(data)
      : data.toString("utf8")
  } catch {
    return null
  }
}

export async function saveSecret(name: string, value: string | null): Promise<void> {
  if (value === null) {
    await rm(file(name), { force: true })
    return
  }
  const data = safeStorage.isEncryptionAvailable()
    ? safeStorage.encryptString(value)
    : Buffer.from(value, "utf8")
  await writeFile(file(name), data, { mode: 0o600 })
}

/** False when there's no keychain (on Linux without GNOME Keyring or KWallet, say). */
export function secretsEncrypted(): boolean {
  return (
    safeStorage.isEncryptionAvailable() &&
    (process.platform !== "linux" || safeStorage.getSelectedStorageBackend() !== "basic_text")
  )
}
