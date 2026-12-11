import { Fragment, type ReactNode } from "react"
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

/**
 * The row of actions under the board: icon over label, the main one filled. `middle`, like Iris,
 * sits in the centre with half the actions on each side.
 */
export function BottomBar({ items, middle }: { items: BarItem[]; middle?: ReactNode }) {
  const half = Math.ceil(items.length / 2)
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        borderTopWidth: 1,
        borderColor: colors.line,
        paddingTop: 6,
        marginHorizontal: -12,
      }}
    >
      {items.map((item, index) => (
        <Fragment key={item.label}>
          {middle && index === half ? middle : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={item.label}
            accessibilityState={{ disabled: !!item.disabled }}
            onPress={item.disabled ? undefined : item.onPress}
            style={({ pressed }) => ({
              flex: 1,
              alignItems: "center",
              justifyContent: "center",
              minHeight: 58,
              opacity: item.disabled ? 0.35 : pressed ? 0.7 : 1,
            })}
          >
            {item.primary ? (
              <View
                style={{
                  minWidth: 64,
                  height: 52,
                  paddingHorizontal: 10,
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
        </Fragment>
      ))}
    </View>
  )
}
