import type { Color, PieceSymbol } from "chess.js"
import { Pressable, View } from "react-native"
import { SvgXml } from "react-native-svg"
import { colors } from "@/theme"
import { PIECE_SVGS } from "./pieces"
import { Sheet } from "./Sheet"
import { Text } from "./ui"

const PROMOTIONS: PieceSymbol[] = ["q", "r", "b", "n"]
const PROMOTION_NAMES: Record<string, string> = { q: "Queen", r: "Rook", b: "Bishop", n: "Knight" }

export function PromotionSheet({
  open,
  color,
  onChoose,
}: {
  open: boolean
  color: Color
  onChoose: (piece: PieceSymbol | null) => void
}) {
  return (
    <Sheet open={open} onClose={() => onChoose(null)}>
      <Text variant="heading">Promote to</Text>
      <View style={{ flexDirection: "row", gap: 10 }}>
        {PROMOTIONS.map((piece) => (
          <Pressable
            key={piece}
            accessibilityRole="button"
            accessibilityLabel={PROMOTION_NAMES[piece]}
            onPress={() => onChoose(piece)}
            style={({ pressed }) => ({
              flex: 1,
              aspectRatio: 1,
              borderRadius: 14,
              backgroundColor: pressed ? colors.inkFaint : colors.inkSoft,
              alignItems: "center",
              justifyContent: "center",
            })}
          >
            <SvgXml xml={PIECE_SVGS[color + piece] ?? null} width="80%" height="80%" />
          </Pressable>
        ))}
      </View>
    </Sheet>
  )
}
