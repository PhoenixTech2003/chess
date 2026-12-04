import { createContext, type ReactNode, useCallback, useContext, useEffect, useState } from "react"
import type { Settings } from "../../shared/api"

type SettingsContext = { settings: Settings; update: (patch: Partial<Settings>) => Promise<void> }

const Context = createContext<SettingsContext | null>(null)

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings | null>(null)

  useEffect(() => {
    window.api.settings.get().then(setSettings)
  }, [])

  const update = useCallback(async (patch: Partial<Settings>) => {
    setSettings((current) => (current ? { ...current, ...patch } : current))
    setSettings(await window.api.settings.set(patch))
  }, [])

  useEffect(() => {
    if (settings) document.documentElement.dataset.boardTheme = settings.boardTheme
  }, [settings])

  if (!settings) return null
  return <Context value={{ settings, update }}>{children}</Context>
}

export function useSettings(): SettingsContext {
  const value = useContext(Context)
  if (!value) throw new Error("useSettings needs a SettingsProvider.")
  return value
}
