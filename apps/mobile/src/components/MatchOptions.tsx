import type { Side } from "@chess/core"
import {
  isFullStrength,
  OPENINGS,
  STRENGTH_PRESETS,
  TIME_CONTROLS,
  type TimeControlId,
} from "@chess/game"
import { useValue } from "@legendapp/state/react"
import { useState } from "react"
import { Pressable, ScrollView, View } from "react-native"
import { settings$ } from "@/data/settings"
import { colors } from "@/theme"
import { Icon } from "./Icon"
import { Sheet } from "./Sheet"
import { SearchField } from "./TabScreen"
import { Text } from "./ui"

export type Option = "side" | "time" | "strength" | "opening"
const titles = {
  side: "Play as",
  time: "Time control",
  strength: "Stockfish strength",
  opening: "Opening",
}
export const sides: Record<Side, string> = { white: "White", random: "Random", black: "Black" }
export function timeName(time: TimeControlId) {
  return time.replace(/\+0$/, " min").replace("+", " + ")
}
const openings = [...OPENINGS].sort(([a, x], [b, y]) => x.localeCompare(y) || a.length - b.length)

export function MatchOptions({
  option,
  close,
  line,
  change,
}: {
  option: Option
  close: () => void
  line: string
  change: (san: string) => void
}) {
  const [query, search] = useState("")
  const time = useValue(settings$.timeControl)
  const side = useValue(settings$.side)
  const elo = useValue(settings$.lastElo)
  const matches = openings.filter(([san, name]) =>
    `${name} ${san}`.toLowerCase().includes(query.trim().toLowerCase()),
  )
  function choice(
    key: string,
    title: string,
    active: boolean,
    choose: () => void,
    detail?: string,
  ) {
    return (
      <Pressable
        accessibilityRole="radio"
        accessibilityState={{ checked: active }}
        key={key}
        onPress={() => {
          choose()
          close()
        }}
        style={({ pressed }) => ({
          backgroundColor: pressed || active ? colors.hover : "transparent",
          borderRadius: 12,
          minHeight: 54,
          paddingHorizontal: 14,
          paddingVertical: 10,
          flexDirection: "row",
          gap: 12,
          alignItems: "center",
        })}
      >
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="bodyStrong" color={active ? colors.brassHi : colors.ink}>
            {title}
          </Text>
          {detail ? (
            <Text variant="small" soft style={{ fontVariant: ["tabular-nums"] }}>
              {detail}
            </Text>
          ) : null}
        </View>
        {active && <Icon name="check" color={colors.brassHi} />}
      </Pressable>
    )
  }
  return (
    <Sheet open onClose={close}>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <Text variant="title" style={{ flex: 1 }}>
          {titles[option]}
        </Text>
        <Pressable
          onPress={close}
          accessibilityRole="button"
          accessibilityLabel="Close options"
          style={{ minWidth: 44, minHeight: 44, justifyContent: "center", alignItems: "center" }}
        >
          <Icon name="close" />
        </Pressable>
      </View>
      {option === "opening" && (
        <SearchField value={query} onChange={search} placeholder="Search by name or moves" />
      )}
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 3 }}>
        {option === "side" &&
          (Object.keys(sides) as Side[]).map((value) =>
            choice(value, sides[value], side === value, () => settings$.side.set(value)),
          )}
        {option === "time" &&
          TIME_CONTROLS.map((value) =>
            choice(value, timeName(value), time === value, () => settings$.timeControl.set(value)),
          )}
        {option === "strength" &&
          STRENGTH_PRESETS.map((preset) =>
            choice(
              preset.name,
              preset.name + (isFullStrength(preset.elo) ? "" : `  ·  ${preset.elo}`),
              elo === preset.elo,
              () => settings$.lastElo.set(preset.elo),
            ),
          )}
        {option === "opening" && (
          <>
            {!query.trim() && choice("start", "Starting position", !line, () => change(""))}
            {matches.map(([san, name]) => choice(san, name, line === san, () => change(san), san))}
            {!matches.length && (
              <Text soft style={{ padding: 16 }}>
                No openings found. You can also set up moves on the board.
              </Text>
            )}
          </>
        )}
      </ScrollView>
    </Sheet>
  )
}
