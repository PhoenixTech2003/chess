import type { SyncStatus } from "@chess/sync"
import type { ReactNode } from "react"
import {
  ActivityIndicator,
  Pressable,
  Text as RNText,
  type StyleProp,
  type TextProps,
  type TextStyle,
  View,
  type ViewStyle,
} from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { colors, fonts } from "@/theme"
import { Icon, type IconName } from "./Icon"

type Variant =
  | "display"
  | "title"
  | "heading"
  | "body"
  | "bodyStrong"
  | "small"
  | "smallStrong"
  | "label"

const VARIANTS: Record<Variant, TextStyle> = {
  display: { fontFamily: fonts.heavy, fontSize: 32, lineHeight: 38 },
  title: { fontFamily: fonts.heavy, fontSize: 26, lineHeight: 32 },
  heading: { fontFamily: fonts.bold, fontSize: 19, lineHeight: 25 },
  body: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 23 },
  bodyStrong: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 23 },
  small: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
  smallStrong: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 20 },
  label: { fontFamily: fonts.semibold, fontSize: 13, lineHeight: 18 },
}

export function Text({
  variant = "body",
  soft,
  color,
  style,
  ...rest
}: TextProps & { variant?: Variant; soft?: boolean; color?: string }) {
  return (
    <RNText
      {...rest}
      style={[VARIANTS[variant], { color: color ?? (soft ? colors.inkFaint : colors.ink) }, style]}
    />
  )
}

/** A screen's safe area and padding. */
export function Screen({
  children,
  style,
  edges = ["top"],
}: {
  children: ReactNode
  style?: StyleProp<ViewStyle>
  edges?: ("top" | "bottom" | "left" | "right")[]
}) {
  return (
    <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: colors.ground }}>
      <View style={[{ flex: 1, paddingHorizontal: 20, paddingTop: 12, gap: 18 }, style]}>
        {children}
      </View>
    </SafeAreaView>
  )
}

type ButtonKind = "primary" | "secondary" | "ghost" | "danger"

const BUTTON: Record<ButtonKind, { bg: string; fg: string; border: string }> = {
  primary: { bg: colors.brass, fg: colors.onBrass, border: colors.brass },
  secondary: { bg: colors.panel, fg: colors.ink, border: colors.lineStrong },
  ghost: { bg: "transparent", fg: colors.inkMuted, border: "transparent" },
  danger: { bg: colors.dangerLine, fg: colors.ink, border: colors.dangerLine },
}

export function Button({
  title,
  onPress,
  kind = "primary",
  icon,
  loading,
  disabled,
  small,
  style,
}: {
  title: string
  onPress?: () => void
  kind?: ButtonKind
  icon?: IconName
  loading?: boolean
  disabled?: boolean
  small?: boolean
  style?: StyleProp<ViewStyle>
}) {
  const { bg, fg, border } = BUTTON[kind]
  const off = disabled || loading
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      onPress={off ? undefined : onPress}
      style={({ pressed }) => [
        {
          minHeight: small ? 44 : 52,
          paddingHorizontal: small ? 16 : 20,
          borderRadius: 12,
          backgroundColor: bg,
          borderWidth: 1,
          borderColor: border,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
          opacity: off ? 0.5 : pressed ? 0.85 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : icon ? (
        <Icon name={icon} size={20} color={fg} />
      ) : null}
      <Text variant={small ? "smallStrong" : "bodyStrong"} color={fg}>
        {title}
      </Text>
    </Pressable>
  )
}

export function IconButton({
  name,
  label,
  onPress,
  disabled,
  size = 44,
  plain,
}: {
  name: IconName
  label: string
  onPress?: () => void
  disabled?: boolean
  size?: number
  plain?: boolean
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      onPress={disabled ? undefined : onPress}
      hitSlop={6}
      style={({ pressed }) => ({
        width: size,
        height: size,
        borderRadius: 12,
        backgroundColor: plain ? "transparent" : pressed ? colors.hover : colors.panel,
        alignItems: "center",
        justifyContent: "center",
        opacity: disabled ? 0.35 : 1,
      })}
    >
      <Icon name={name} color={colors.inkSoft} />
    </Pressable>
  )
}

/** A choice in a row of choices, like a filter or a time control. */
export function Chip({
  label,
  selected,
  onPress,
}: {
  label: string
  selected?: boolean
  onPress?: () => void
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected: !!selected }}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 40,
        paddingHorizontal: 14,
        borderRadius: 20,
        justifyContent: "center",
        backgroundColor: selected ? colors.brass : pressed ? colors.hover : colors.panel,
        borderWidth: 1,
        borderColor: selected ? colors.brass : colors.lineStrong,
      })}
    >
      <Text variant="smallStrong" color={selected ? colors.onBrass : colors.inkSoft}>
        {label}
      </Text>
    </Pressable>
  )
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View
      style={[
        {
          backgroundColor: colors.well,
          borderRadius: 16,
          borderWidth: 1,
          borderColor: colors.line,
          padding: 16,
          gap: 12,
        },
        style,
      ]}
    >
      {children}
    </View>
  )
}

/** A screen's top row: back button, title, and anything at the end. */
export function Header({
  title,
  onBack,
  end,
}: {
  title: string
  onBack?: () => void
  end?: ReactNode
}) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44 }}>
      {onBack ? <IconButton name="back" label="Back" onPress={onBack} plain /> : null}
      <Text variant="heading" numberOfLines={1} style={{ flex: 1 }}>
        {title}
      </Text>
      {end}
    </View>
  )
}

const BADGE: Record<SyncStatus, { text: string; bg: string; fg: string }> = {
  synced: { text: "Synced", bg: colors.okBg, fg: colors.ok },
  syncing: { text: "Syncing…", bg: "#3b3524", fg: colors.brassHi },
  offline: { text: "Offline, will sync later", bg: colors.lineStrong, fg: colors.inkSoft },
}

export function SyncBadge({ status }: { status: SyncStatus }) {
  const badge = BADGE[status]
  return (
    <View
      accessibilityRole="text"
      accessibilityLiveRegion="polite"
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        minHeight: 28,
        paddingHorizontal: 12,
        borderRadius: 14,
        alignSelf: "flex-start",
        backgroundColor: badge.bg,
      }}
    >
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: badge.fg }} />
      <Text variant="label" color={badge.fg}>
        {badge.text}
      </Text>
    </View>
  )
}
