export const MIN_ELO = 1320
export const MAX_ELO = 3190

export type StrengthPreset = { name: string; elo: number }

export const STRENGTH_PRESETS: readonly StrengthPreset[] = [
  { name: "Novice", elo: 1320 },
  { name: "Casual", elo: 1500 },
  { name: "Club", elo: 1700 },
  { name: "Strong club", elo: 1900 },
  { name: "Expert", elo: 2200 },
  { name: "Master", elo: 2500 },
  { name: "Grandmaster", elo: 2800 },
  { name: "Full strength", elo: MAX_ELO },
]

/** At MAX_ELO the engine plays without a strength limit. */
export function isFullStrength(elo: number): boolean {
  return elo >= MAX_ELO
}

export function strengthLabel(elo: number): string {
  let label = STRENGTH_PRESETS[0]?.name ?? ""
  for (const preset of STRENGTH_PRESETS) if (elo >= preset.elo) label = preset.name
  return label
}

export function clampElo(elo: number): number {
  return Math.min(MAX_ELO, Math.max(MIN_ELO, Math.round(elo)))
}
