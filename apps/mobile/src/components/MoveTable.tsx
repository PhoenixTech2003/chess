import { type GameReview, RATING_COLORS, RATING_MARK, RATING_TEXT } from "@chess/game"
import { type ComponentRef, useEffect, useRef, useState } from "react"
import { Pressable, ScrollView, View } from "react-native"
import { colors } from "@/theme"
import { Text } from "./ui"

/** A scoresheet for the space between the players on a landscape board. */
export function MoveTable({
  moves,
  current,
  onPick,
  review,
}: {
  moves: string[]
  current: number
  onPick: (ply: number) => void
  review?: GameReview | null
}) {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null)
  const [height, setHeight] = useState(0)
  const rowHeight = 44
  useEffect(() => {
    const row = Math.floor((current - 1) / 2)
    scroll.current?.scrollTo({
      y: Math.max(0, (row + 0.5) * rowHeight - height / 2),
      animated: false,
    })
  }, [current, height])

  function cell(ply: number) {
    const san = moves[ply - 1]
    if (!san) return <View style={{ flex: 1 }} />
    const selected = current === ply
    const rating = review?.moves[ply - 1]?.rating
    const mark = rating && RATING_MARK[rating]
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={rating ? `${san}, ${RATING_TEXT[rating]}` : san}
        accessibilityState={{ selected }}
        onPress={() => onPick(ply)}
        style={({ pressed }) => ({
          flex: 1,
          justifyContent: "center",
          paddingLeft: 12,
          borderRadius: 8,
          backgroundColor: selected ? colors.brass : pressed ? colors.hover : "transparent",
        })}
      >
        <Text variant="bodyStrong" numberOfLines={1} color={selected ? colors.onBrass : colors.ink}>
          {san}
          {rating && mark && (
            <Text variant="bodyStrong" color={selected ? colors.onBrass : RATING_COLORS[rating]}>
              {mark}
            </Text>
          )}
        </Text>
      </Pressable>
    )
  }
  return (
    <View style={{ flex: 1, backgroundColor: colors.sunk, borderRadius: 12, overflow: "hidden" }}>
      <View
        style={{
          flexDirection: "row",
          paddingLeft: 48,
          paddingVertical: 8,
          borderBottomWidth: 1,
          borderColor: colors.line,
        }}
      >
        <Text variant="label" soft style={{ flex: 1, paddingLeft: 12 }}>
          White
        </Text>
        <Text variant="label" soft style={{ flex: 1, paddingLeft: 12 }}>
          Black
        </Text>
      </View>
      <ScrollView
        ref={scroll}
        onLayout={(e) => setHeight(e.nativeEvent.layout.height)}
        style={{ flex: 1 }}
      >
        {moves.length === 0 && (
          <Text variant="small" soft style={{ padding: 16 }}>
            First move
          </Text>
        )}
        {Array.from({ length: Math.ceil(moves.length / 2) }, (_, i) => (
          <View
            // biome-ignore lint/suspicious/noArrayIndexKey: the move number identifies the scoresheet row
            key={i + 1}
            style={{
              flexDirection: "row",
              height: rowHeight,
              alignItems: "stretch",
              paddingVertical: 2,
              paddingRight: 4,
            }}
          >
            <Text
              variant="small"
              soft
              style={{
                width: 48,
                textAlign: "center",
                alignSelf: "center",
                fontVariant: ["tabular-nums"],
              }}
            >
              {i + 1}.
            </Text>
            {cell(2 * i + 1)}
            {cell(2 * i + 2)}
          </View>
        ))}
      </ScrollView>
    </View>
  )
}
