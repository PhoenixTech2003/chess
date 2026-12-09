import { useEffect } from "react"
import { type DimensionValue, View } from "react-native"
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated"
import { colors } from "@/theme"

/** A placeholder block that gently pulses while what goes here loads. */
export function Skeleton({
  width = "100%",
  height,
  radius = 10,
}: {
  width?: DimensionValue
  height: DimensionValue
  radius?: number
}) {
  const still = useReducedMotion()
  const glow = useSharedValue(0.55)
  useEffect(() => {
    if (!still) glow.value = withRepeat(withTiming(1, { duration: 800 }), -1, true)
  }, [still, glow])
  const style = useAnimatedStyle(() => ({ opacity: glow.value }))
  return (
    <Animated.View
      style={[{ width, height, borderRadius: radius, backgroundColor: colors.hover }, style]}
    />
  )
}

/** A game card's shape: the result stripe, three lines of text and the accuracy. */
export function GameCardSkeleton() {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        backgroundColor: colors.well,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: colors.line,
        padding: 14,
      }}
    >
      <Skeleton width={6} height={58} radius={3} />
      <View style={{ flex: 1, gap: 7 }}>
        <Skeleton width="55%" height={16} />
        <Skeleton width="75%" height={12} />
        <Skeleton width="40%" height={12} />
      </View>
      <Skeleton width={44} height={26} radius={8} />
    </View>
  )
}

/** Whole screens' worth: the list of games while the phone's copy loads. */
export function GameListSkeleton() {
  return (
    <View accessibilityLabel="Loading your games" accessible style={{ gap: 10 }}>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <GameCardSkeleton key={i} />
      ))}
    </View>
  )
}
