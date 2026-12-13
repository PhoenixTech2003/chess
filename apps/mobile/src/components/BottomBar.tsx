import { Pressable, View } from "react-native"
import { colors } from "@/theme"
import { Icon, type IconName } from "./Icon"
import { Text } from "./ui"

export type BarItem = {
  icon: IconName
  label: string
  onPress: () => void
  disabled?: boolean
  /** The screen's main action: a filled tile, like Next puzzle. */
  primary?: boolean
}

export function BottomBar({ items }: { items: BarItem[] }) {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        borderTopWidth: 1,
        borderColor: colors.lineStrong,
        backgroundColor: colors.sunk,
        paddingHorizontal: 4,
        paddingBottom: 6,
        paddingTop: 6,
        marginHorizontal: -12,
      }}
    >
      {items.map((item) => (
        <Pressable
          key={item.label}
          accessibilityRole="button"
          accessibilityLabel={item.label}
          accessibilityState={{ disabled: !!item.disabled }}
          onPress={item.disabled ? undefined : item.onPress}
          style={({ pressed }) => ({
            flex: 1,
            alignItems: "center",
            justifyContent: "center",
            minHeight: 52,
            opacity: item.disabled ? 0.35 : pressed ? 0.7 : 1,
          })}
        >
          {item.primary ? (
            <View
              style={{
                width: "100%",
                height: 52,
                paddingHorizontal: 2,
                borderRadius: 12,
                backgroundColor: colors.brass,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Icon name={item.icon} color={colors.onBrass} />
              <Text variant="label" color={colors.onBrass} numberOfLines={1}>
                {item.label}
              </Text>
            </View>
          ) : (
            <>
              <Icon name={item.icon} color={colors.inkSoft} />
              <Text variant="label" soft numberOfLines={1}>
                {item.label}
              </Text>
            </>
          )}
        </Pressable>
      ))}
    </View>
  )
}
