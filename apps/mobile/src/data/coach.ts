import type { CoachApi } from "@chess/core"
import {
  cleanIrisLine,
  fallbackIrisLine,
  IRIS_DEEPSEEK,
  IRIS_SHARP_SYSTEM,
  type IrisEvent,
  irisSharpPrompt,
} from "@chess/game"
import { observable } from "@legendapp/state"
import * as SecureStore from "expo-secure-store"
import { analysePosition } from "@/engine/engine"

// The key lives in SecureStore (the iOS Keychain or the Android Keystore), never in settings.
const KEY = "deepseek-key"
let key: string | null = null

/** Whether a DeepSeek key is saved; the key itself stays out of the UI. */
export const deepseekKeySaved$ = observable<boolean | null>(null)

async function deepseekKey(): Promise<string> {
  if (key === null) {
    key = (await SecureStore.getItemAsync(KEY)) ?? ""
    deepseekKeySaved$.set(!!key)
  }
  return key
}
void deepseekKey()

/** Saves the key (encrypted by the OS), or removes it with null. */
export async function setDeepseekKey(value: string | null): Promise<void> {
  const trimmed = value?.trim() || null
  if (trimmed) await SecureStore.setItemAsync(KEY, trimmed)
  else await SecureStore.deleteItemAsync(KEY)
  key = trimmed ?? ""
  deepseekKeySaved$.set(!!trimmed)
}

// Her last few lines, so she doesn't repeat herself.
const said: string[] = []
function remember(line: string): string {
  said.push(line)
  if (said.length > 5) said.shift()
  return line
}

/**
 * One of Iris's lines from DeepSeek's sharp profile, whole (the phone's fetch can't stream), or
 * null when there's no key, it fails, it's slow or the line breaks a rule.
 */
async function deepseekLine(event: IrisEvent): Promise<string | null> {
  const apiKey = await deepseekKey()
  if (!apiKey) return null
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 10_000)
  try {
    const response = await fetch(`${IRIS_DEEPSEEK.baseURL}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: IRIS_DEEPSEEK.model,
        thinking: IRIS_DEEPSEEK.thinking,
        temperature: IRIS_DEEPSEEK.temperature,
        max_tokens: IRIS_DEEPSEEK.maxTokens,
        messages: [
          { role: "system", content: IRIS_SHARP_SYSTEM },
          { role: "user", content: irisSharpPrompt(event, said) },
        ],
      }),
      signal: controller.signal,
    })
    if (!response.ok) return null
    const data = (await response.json()) as { choices?: { message?: { content?: unknown } }[] }
    const text = data.choices?.[0]?.message?.content
    return typeof text === "string" ? cleanIrisLine(text, event.arrow, "sharp") : null
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

/** Iris on the phone: the phone's Stockfish rates moves, DeepSeek or her written lines talk. */
export const phoneCoach: CoachApi = {
  status: async () => true,
  analyse: analysePosition,
  async speak(event, onText) {
    const line = (await deepseekLine(event)) ?? fallbackIrisLine(event)
    onText(line)
    return remember(line)
  },
}

/** A line for a moment in a reviewed game, or null to keep the written one. */
export async function reviewMomentLine(event: IrisEvent): Promise<string | null> {
  const line = await deepseekLine(event)
  return line ? remember(line) : null
}
