import { BOARD_THEMES } from "@chess/game"
import { useValue } from "@legendapp/state/react"
import { View } from "react-native"
import { SvgXml } from "react-native-svg"
import { settings$ } from "@/data/settings"
import { PIECE_SVGS } from "./pieces"

/** A small, still board for previews: a position from FEN, in the person's board colours. */
export function MiniBoard({
  fen,
  size,
  flipped = false,
  label,
}: {
  fen: string
  size: number
  flipped?: boolean
  label: string
}) {
  const theme = BOARD_THEMES[useValue(settings$.boardTheme)] ?? BOARD_THEMES.steel
  const rows = (fen.split(" ")[0] ?? "").split("/")
  const cells: (string | null)[] = []
  for (const row of rows) {
    for (const ch of row) {
      if (/\d/.test(ch)) cells.push(...Array<null>(Number(ch)).fill(null))
      else cells.push(ch === ch.toUpperCase() ? `w${ch.toLowerCase()}` : `b${ch}`)
    }
  }
  const shown = flipped ? cells.slice().reverse() : cells
  const cell = size / 8
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      style={{
        width: size,
        height: size,
        borderRadius: Math.max(6, size / 14),
        overflow: "hidden",
        flexDirection: "row",
        flexWrap: "wrap",
      }}
    >
      {shown.slice(0, 64).map((piece, i) => {
        const light = (Math.floor(i / 8) + (i % 8)) % 2 === 0
        return (
          <View
            // biome-ignore lint/suspicious/noArrayIndexKey: the 64 squares never move
            key={i}
            style={{ width: cell, height: cell, backgroundColor: light ? theme.light : theme.dark }}
          >
            {piece ? <SvgXml xml={PIECE_SVGS[piece] ?? null} width={cell} height={cell} /> : null}
          </View>
        )
      })}
    </View>
  )
}
