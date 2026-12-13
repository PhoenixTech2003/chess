import { BOARD_THEME_NAMES, BOARD_THEMES, type BoardTheme } from "@chess/game"
import { useValue } from "@legendapp/state/react"
import { useState } from "react"
import { Pressable, ScrollView, Switch, View } from "react-native"
import { type BoardStyle, settings$ } from "@/data/settings"
import { colors } from "@/theme"
import { Icon } from "./Icon"
import { Sheet } from "./Sheet"
import { Button, Text } from "./ui"

const styles: Record<BoardStyle, string> = {
  flat: "Classic 2D",
  classic: "Classic 3D",
  medieval: "Medieval 3D",
}

function Swatch({ theme }: { theme: BoardTheme }) {
  const { light, dark } = BOARD_THEMES[theme]
  return (
    <View
      style={{ width: 22, height: 22, backgroundColor: light, borderRadius: 4, overflow: "hidden" }}
    >
      <View style={{ width: 11, height: 11, backgroundColor: dark }} />
      <View style={{ width: 11, height: 11, backgroundColor: dark, alignSelf: "flex-end" }} />
    </View>
  )
}

export function ThemeMenu({ compact = false }: { compact?: boolean }) {
  const [open, setOpen] = useState(false)
  const theme = useValue(settings$.boardTheme)
  const style = useValue(settings$.boardStyle)
  const sounds = useValue(settings$.boardSounds)
  const close = () => setOpen(false)
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`Board themes, ${styles[style]}, ${BOARD_THEME_NAMES[theme]}`}
        onPress={() => setOpen(true)}
        style={{
          minHeight: 44,
          flexDirection: "row",
          gap: 7,
          paddingHorizontal: 8,
          alignItems: "center",
        }}
      >
        <Swatch theme={theme} />
        {!compact && (
          <Text variant="smallStrong">
            {style === "flat" ? "2D" : style === "classic" ? "3D" : "Medieval"}
          </Text>
        )}
        <Icon name="down" size={16} color={colors.brassHi} />
      </Pressable>
      <Sheet open={open} onClose={close}>
        <Text variant="title">Board themes</Text>
        <ScrollView contentContainerStyle={{ gap: 8 }}>
          {(Object.keys(styles) as BoardStyle[]).map((key) => (
            <Pressable
              key={key}
              accessibilityRole="radio"
              accessibilityState={{ checked: key === style }}
              onPress={() => settings$.boardStyle.set(key)}
              style={{
                flexDirection: "row",
                alignItems: "center",
                minHeight: 46,
                paddingHorizontal: 16,
                borderRadius: 12,
                backgroundColor: key === style ? colors.hover : colors.sunk,
              }}
            >
              <Text style={{ flex: 1 }} color={style === key ? colors.brassHi : colors.ink}>
                {styles[key]}
              </Text>
              {style === key && <Icon name="check" color={colors.brassHi} />}
            </Pressable>
          ))}
          {style !== "flat" && (
            <Text soft variant="small">
              Drag empty space to rotate. Pinch to zoom. Tap or drag a piece to move.
            </Text>
          )}
          <Text variant="heading" style={{ marginTop: 10 }}>
            Squares
          </Text>
          {(Object.keys(BOARD_THEMES) as BoardTheme[]).map((key) => (
            <Pressable
              key={key}
              accessibilityRole="radio"
              accessibilityState={{ checked: theme === key }}
              onPress={() => settings$.boardTheme.set(key)}
              style={{
                flexDirection: "row",
                gap: 12,
                minHeight: 44,
                alignItems: "center",
                paddingHorizontal: 12,
              }}
            >
              <Swatch theme={key} />
              <Text style={{ flex: 1 }}>{BOARD_THEME_NAMES[key]}</Text>
              {theme === key && <Icon name="check" color={colors.brassHi} />}
            </Pressable>
          ))}
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              paddingTop: 8,
              borderTopWidth: 1,
              borderColor: colors.lineStrong,
            }}
          >
            <Text style={{ flex: 1 }}>Board sounds</Text>
            <Switch
              accessibilityLabel="Board sounds"
              value={sounds}
              onValueChange={(value) => settings$.boardSounds.set(value)}
              trackColor={{ true: colors.brass }}
            />
          </View>
        </ScrollView>
        <Button title="Done" onPress={close} />
      </Sheet>
    </>
  )
}
