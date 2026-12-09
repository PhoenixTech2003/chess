import { loadSecret, saveSecret } from "./secrets"

// The sign-in tokens, encrypted with the OS keychain when it's available.
export const loadSession = () => loadSecret("session")
export const saveSession = (json: string | null) => saveSecret("session", json)
