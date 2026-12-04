/** The desktop app's colours (packages/ui/src/theme.css), for the phone. */
export const colors = {
  ground: "#1a2130",
  panel: "#222b3d",
  well: "#1f2738",
  sunk: "#141a24",
  line: "#2b3448",
  lineStrong: "#34405a",
  hover: "#2b3549",
  ink: "#e8ebf1",
  inkSoft: "#c3cad7",
  inkMuted: "#b6bfce",
  inkFaint: "#9aa5b8",
  inkDim: "#7f8ba2",
  brass: "#d4a84b",
  brassHi: "#e3bc66",
  onBrass: "#1a2130",
  danger: "#f0a097",
  dangerLine: "#5a3a3a",
  ok: "#9ed3b4",
  okBg: "#2e4a3b",
} as const

export const fonts = {
  regular: "Archivo_400Regular",
  medium: "Archivo_500Medium",
  semibold: "Archivo_600SemiBold",
  bold: "Archivo_700Bold",
  heavy: "Archivo_800ExtraBold",
  pieces: "NotoSansSymbols2_400Regular",
} as const

/** Board squares: the desktop's "steel" theme. */
export const board = {
  light: "#c9d0db",
  dark: "#6b7b98",
  lightLast: "#e2cb8b",
  darkLast: "#b0965a",
  lightSelected: "#eac766",
  darkSelected: "#c9a443",
  coordOnLight: "#6b7b98",
  coordOnDark: "#c9d0db",
} as const

export const TONE_COLOR = {
  good: colors.ok,
  muted: colors.inkFaint,
  warn: "#e7c26a",
  bad: colors.danger,
} as const
