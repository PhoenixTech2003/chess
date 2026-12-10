import { type ReactNode, useState } from "react"
import { type FlatListProps, ScrollView, StyleSheet, TextInput, View } from "react-native"
import Animated, {
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
} from "react-native-reanimated"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import Svg, { Rect } from "react-native-svg"
import { colors, fonts } from "@/theme"
import { Icon } from "./Icon"
import { IconButton, Text } from "./ui"

type ListProps<T> = Pick<
  FlatListProps<T>,
  "data" | "renderItem" | "keyExtractor" | "ListEmptyComponent"
>

/**
 * A tab's screen: a large title that shrinks into the top row as you scroll, actions at the end
 * of that row, and a toolbar (search, chips) that stays put under it. Content scrolls under the
 * header, either `children` or a virtualised `list`.
 */
export function TabScreen<T>({
  title,
  subtitle,
  actions,
  toolbar,
  list,
  children,
}: {
  title: string
  subtitle?: ReactNode
  actions?: ReactNode
  toolbar?: ReactNode
  list?: ListProps<T>
  children?: ReactNode
}) {
  const insets = useSafeAreaInsets()
  const still = useReducedMotion()
  const offset = useSharedValue(0)
  const [titleHeight, setTitleHeight] = useState(subtitle ? 72 : 44)
  const [rowHeight, setRowHeight] = useState(44)
  const [toolbarHeight, setToolbarHeight] = useState(0)
  const [viewport, setViewport] = useState(0)
  const collapse = titleHeight + 20
  const top = insets.top + 8
  const headerHeight = top + rowHeight + collapse + toolbarHeight + 12

  const progress = useDerivedValue(() => Math.min(1, Math.max(0, offset.value) / collapse))
  const onScroll = useAnimatedScrollHandler((event) => {
    offset.value = Math.max(0, event.contentOffset.y)
  })
  const space = useAnimatedStyle(() => ({ height: collapse * (1 - progress.value) }))
  const brand = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - progress.value * 4) }))
  const large = useAnimatedStyle(() => ({
    opacity: still
      ? Number(progress.value < 0.5)
      : Math.max(0, 1 - Math.max(0, progress.value - 0.5) / 0.35),
    transform: still
      ? []
      : [{ translateY: -(rowHeight + 12) * progress.value }, { scale: 1 - 0.5 * progress.value }],
  }))
  const compact = useAnimatedStyle(() => ({
    opacity: still
      ? Number(progress.value >= 0.5)
      : Math.min(1, Math.max(0, (progress.value - 0.6) / 0.35)),
  }))
  const sub = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - progress.value * 3) }))

  const scrollProps = {
    onScroll,
    scrollEventThrottle: 16,
    keyboardShouldPersistTaps: "handled" as const,
    keyboardDismissMode: "on-drag" as const,
    showsVerticalScrollIndicator: false,
    contentContainerStyle: {
      paddingTop: headerHeight + 16,
      paddingBottom: 24,
      paddingHorizontal: 20,
      gap: list ? 10 : 18,
      // A short page can still collapse its title.
      minHeight: viewport + collapse,
    },
    style: { flex: 1 },
  }

  return (
    <View
      style={{ flex: 1, backgroundColor: colors.ground }}
      onLayout={(event) => setViewport(event.nativeEvent.layout.height)}
    >
      {list ? (
        <Animated.FlatList {...list} {...scrollProps} />
      ) : (
        <Animated.ScrollView {...scrollProps}>{children}</Animated.ScrollView>
      )}

      <View pointerEvents="box-none" style={[styles.header, { paddingTop: top }]}>
        <View
          onLayout={(event) => setRowHeight(event.nativeEvent.layout.height)}
          style={styles.row}
        >
          <View style={styles.titleSlot} pointerEvents="none">
            <Animated.View
              style={[styles.brand, brand]}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            >
              <Logo />
              <Text style={{ fontFamily: fonts.heavy, fontSize: 20, letterSpacing: -0.2 }}>
                Chess
              </Text>
            </Animated.View>
            <Animated.View
              style={compact}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            >
              <Text variant="heading" numberOfLines={1}>
                {title}
              </Text>
            </Animated.View>
          </View>
          {actions ? <View style={styles.actions}>{actions}</View> : null}
        </View>
        <Animated.View style={space} pointerEvents="none">
          <View
            style={styles.expanded}
            onLayout={(event) => setTitleHeight(event.nativeEvent.layout.height)}
          >
            <Animated.View style={[{ transformOrigin: "left top" }, large]}>
              <Text accessibilityRole="header" numberOfLines={1} style={styles.largeTitle}>
                {title}
              </Text>
            </Animated.View>
            {subtitle ? (
              <Animated.View style={[{ marginTop: 6 }, sub]}>
                <Text variant="small" soft numberOfLines={2}>
                  {subtitle}
                </Text>
              </Animated.View>
            ) : null}
          </View>
        </Animated.View>
        {toolbar ? (
          <View
            style={{ paddingTop: 16, gap: 12 }}
            onLayout={(event) => setToolbarHeight(event.nativeEvent.layout.height)}
          >
            {toolbar}
          </View>
        ) : null}
      </View>
    </View>
  )
}

/** The app's mark: two brass squares on a board. */
export function Logo({ size = 22 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Rect x={0} y={0} width={12} height={12} fill={colors.brass} />
      <Rect x={12} y={12} width={12} height={12} fill={colors.brass} />
      <Rect x={12} y={0} width={12} height={12} fill={colors.lineStrong} />
      <Rect x={0} y={12} width={12} height={12} fill={colors.lineStrong} />
    </Svg>
  )
}

/** A search box, with a button to clear it. */
export function SearchField({
  value,
  onChange,
  placeholder,
  onSubmit,
}: {
  value: string
  onChange: (value: string) => void
  placeholder: string
  onSubmit?: () => void
}) {
  return (
    <View style={styles.search}>
      <Icon name="search" size={18} color={colors.inkDim} />
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.inkDim}
        accessibilityLabel={placeholder}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        onSubmitEditing={onSubmit}
        style={styles.searchInput}
      />
      {value ? (
        <IconButton
          name="close"
          label="Clear search"
          size={36}
          plain
          onPress={() => onChange("")}
        />
      ) : null}
    </View>
  )
}

/** A row of chips that scrolls sideways, edge to edge, when it doesn't fit. */
export function ChipRow({ children }: { children: ReactNode }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={{ flexGrow: 0, marginHorizontal: -20 }}
      contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }}
    >
      {children}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  header: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    paddingBottom: 12,
    backgroundColor: colors.ground,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.lineStrong,
  },
  row: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 8 },
  titleSlot: { flex: 1, minWidth: 0, justifyContent: "center" },
  brand: { position: "absolute", flexDirection: "row", alignItems: "center", gap: 10 },
  actions: { flexDirection: "row", alignItems: "center", gap: 8 },
  expanded: { position: "absolute", top: 12, left: 0, right: 0 },
  largeTitle: { fontFamily: fonts.heavy, fontSize: 36, lineHeight: 42, letterSpacing: -1 },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 46,
    paddingLeft: 14,
    paddingRight: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.sunk,
  },
  searchInput: {
    flex: 1,
    minHeight: 44,
    color: colors.ink,
    fontFamily: fonts.regular,
    fontSize: 16,
  },
})
