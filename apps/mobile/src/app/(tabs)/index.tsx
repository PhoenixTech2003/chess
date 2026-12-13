import { type Side, useOpening } from "@chess/core"
import {
  isFullStrength,
  openingName,
  STRENGTH_PRESETS,
  strengthLabel,
  TIME_CONTROLS,
} from "@chess/game"
import { useValue } from "@legendapp/state/react"
import { router } from "expo-router"
import { useState } from "react"
import { Pressable, ScrollView, StyleSheet, View } from "react-native"
import { Board } from "@/components/Board"
import { BoardLayout, BoardSpace, useBoardLayout } from "@/components/BoardSpace"
import { Icon, type IconName } from "@/components/Icon"
import { MatchOptions, type Option, sides, timeName } from "@/components/MatchOptions"
import { PromotionSheet } from "@/components/PromotionSheet"
import { Stockfish } from "@/components/Stockfish"
import { Logo } from "@/components/TabScreen"
import { ThemeMenu } from "@/components/ThemeMenu"
import { IconButton, Screen, Text } from "@/components/ui"
import { useBoardSounds } from "@/components/useBoardSounds"
import { settings$ } from "@/data/settings"
import { colors, fonts } from "@/theme"

export default function Play() {
  const elo = useValue(settings$.lastElo)
  const side = useValue(settings$.side)
  const time = useValue(settings$.timeControl)
  const showTargets = useValue(settings$.showTargets)
  const sounds = useValue(settings$.boardSounds)
  const { playMove } = useBoardSounds()
  const opening = useOpening("", playMove)
  const { line, board, turn, over } = opening
  const [option, show] = useState<Option | null>(null)
  const { height, width, wide } = useBoardLayout()
  const compact = height < 740
  const short = !wide && height < 680
  const weaker = STRENGTH_PRESETS.filter((p) => p.elo < elo).at(-1)
  const stronger = STRENGTH_PRESETS.find((p) => p.elo > elo)
  function start() {
    router.push({
      pathname: "/game",
      params: { elo: String(elo), side, time, game: String(Date.now()), opening: line },
    })
  }
  function picker(target: Option, icon: IconName, label: string, value: string) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${value}`}
        onPress={() => show(target)}
        style={({ pressed }) => [
          styles.picker,
          { backgroundColor: pressed ? colors.hover : colors.panel },
        ]}
      >
        <Icon name={icon} size={19} color={colors.brassHi} />
        <Text variant="smallStrong" numberOfLines={1} style={{ flexShrink: 1 }}>
          {value}
        </Text>
        <Icon name="down" size={16} color={colors.inkFaint} />
      </Pressable>
    )
  }

  const strength = !short && (
    <View style={[styles.row, { paddingHorizontal: 4 }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Choose Stockfish strength"
        onPress={() => show("strength")}
        style={[styles.row, { flex: 1 }]}
      >
        <Stockfish size={compact ? 40 : 48} />
        <View style={{ flex: 1 }}>
          <Text variant="heading">Stockfish</Text>
          <Text variant="small" soft numberOfLines={1}>
            {strengthLabel(elo)}
          </Text>
        </View>
      </Pressable>
      <View style={[styles.row, { gap: 0, borderRadius: 14, backgroundColor: colors.panel }]}>
        <IconButton
          name="minus"
          label="Lower strength"
          plain
          disabled={!weaker}
          onPress={() => weaker && settings$.lastElo.set(weaker.elo)}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Set rating"
          onPress={() => show("strength")}
          style={{ minWidth: 50, minHeight: 44, justifyContent: "center" }}
        >
          <Text
            accessibilityLiveRegion="polite"
            variant="bodyStrong"
            color={colors.brassHi}
            style={{ textAlign: "center", fontVariant: ["tabular-nums"] }}
          >
            {isFullStrength(elo) ? "Max" : elo}
          </Text>
        </Pressable>
        <IconButton
          name="plus"
          label="Raise strength"
          plain
          disabled={!stronger}
          onPress={() => stronger && settings$.lastElo.set(stronger.elo)}
        />
      </View>
    </View>
  )

  const position = (
    <View style={[styles.row, { paddingHorizontal: 4, gap: 2 }]}>
      <Pressable
        onPress={() => show("opening")}
        accessibilityRole="button"
        accessibilityLabel="Choose opening"
        style={[styles.row, { flex: 1, minHeight: 44 }]}
      >
        <Icon name="book" size={21} color={colors.brassHi} />
        <View style={{ flexShrink: 1 }}>
          <Text variant="bodyStrong" numberOfLines={1}>
            {line ? (openingName(line.split(" ")) ?? "Custom position") : "Starting position"}
          </Text>
          <Text variant="label" soft numberOfLines={1}>
            {over
              ? "Game over. Undo a move."
              : line
                ? turn === "w"
                  ? "White to move"
                  : "Black to move"
                : "Choose an opening or move a piece"}
          </Text>
        </View>
        <Icon name="down" size={16} color={colors.inkFaint} />
      </Pressable>
      {line ? (
        <>
          <IconButton name="undo" plain label="Undo opening move" onPress={opening.undo} />
          <IconButton name="close" plain label="Reset board" onPress={() => opening.change("")} />
        </>
      ) : null}
    </View>
  )
  return (
    <Screen
      edges={["top", "left", "right"]}
      style={{
        paddingTop: wide ? 8 : compact ? 0 : 6,
        paddingHorizontal: 12,
        paddingBottom: wide ? 8 : 0,
        gap: 0,
      }}
    >
      <BoardLayout
        gap={wide ? 0 : compact ? 4 : 8}
        before={
          <>
            <View style={[styles.row, { paddingLeft: 5, paddingBottom: compact ? 0 : 6 }]}>
              {short ? (
                <Pressable
                  accessibilityLabel="Choose Stockfish strength"
                  accessibilityRole="button"
                  style={[styles.row, { flex: 1, minHeight: 44 }]}
                  onPress={() => show("strength")}
                >
                  <Stockfish size={34} />
                  <Text variant="bodyStrong" numberOfLines={1}>
                    Stockfish
                  </Text>
                  <Text variant="smallStrong" color={colors.brassHi}>
                    {isFullStrength(elo) ? "Max" : elo}
                  </Text>
                  <Icon name="down" size={14} color={colors.inkSoft} />
                </Pressable>
              ) : (
                <>
                  <Logo size={34} />
                  <Text
                    accessibilityRole="header"
                    variant="title"
                    style={{ letterSpacing: -1, flex: 1 }}
                  >
                    Chess
                  </Text>
                </>
              )}
              <ThemeMenu compact={short || width < 360} />
              <IconButton
                name={sounds ? "sound" : "mute"}
                label={sounds ? "Mute board sounds" : "Enable board sounds"}
                onPress={() => settings$.boardSounds.set(!sounds)}
                plain
              />
            </View>
            {!wide && strength}
          </>
        }
        board={
          <BoardSpace>
            {(size) => (
              <Board
                {...board}
                size={size}
                orientation={side === "black" ? "b" : "w"}
                targets={showTargets ? board.targets : []}
              />
            )}
          </BoardSpace>
        }
      >
        {wide ? (
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{
              flexGrow: 1,
              justifyContent: "space-evenly",
              gap: 16,
              paddingVertical: 4,
            }}
          >
            {strength}
            {position}
            <View style={{ gap: 8 }}>
              <Text variant="smallStrong" soft>
                Play as
              </Text>
              <View style={styles.row}>
                {(Object.keys(sides) as Side[]).map((value) => (
                  <Choice
                    key={value}
                    label={sides[value]}
                    selected={value === side}
                    onPress={() => settings$.side.set(value)}
                  />
                ))}
              </View>
            </View>
            <View style={{ gap: 8 }}>
              <Text variant="smallStrong" soft>
                Time control
              </Text>
              {[TIME_CONTROLS.slice(0, 3), TIME_CONTROLS.slice(3)].map((row) => (
                <View key={row[0]} style={styles.row}>
                  {row.map((value) => (
                    <Choice
                      key={value}
                      label={timeName(value)}
                      selected={value === time}
                      onPress={() => settings$.timeControl.set(value)}
                    />
                  ))}
                </View>
              ))}
            </View>
          </ScrollView>
        ) : (
          <>
            {position}
            <View style={styles.row}>
              {picker("side", "knight", "Play as", sides[side])}
              {picker("time", "clock", "Time control", timeName(time))}
            </View>
          </>
        )}
        <View style={{ paddingBottom: compact ? 8 : 12 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: over }}
            disabled={over}
            onPress={start}
            style={({ pressed }) => [
              styles.row,
              {
                justifyContent: "center",
                borderRadius: 15,
                minHeight: compact ? 50 : 58,
                backgroundColor: pressed ? colors.brassHi : colors.brass,
                opacity: over ? 0.5 : 1,
              },
            ]}
          >
            <Icon name="play" filled size={21} color={colors.onBrass} />
            <Text variant="heading" color={colors.onBrass} style={{ fontFamily: fonts.heavy }}>
              {line ? "Play from here" : "Play Stockfish"}
            </Text>
          </Pressable>
        </View>
      </BoardLayout>
      {option && (
        <MatchOptions
          option={option}
          close={() => show(null)}
          line={line}
          change={opening.change}
        />
      )}
      <PromotionSheet open={!!opening.promotion} color={turn} onChoose={opening.promote} />
    </Screen>
  )
}
function Choice({
  label,
  selected,
  onPress,
}: {
  label: string
  selected: boolean
  onPress: () => void
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.picker,
        {
          paddingHorizontal: 2,
          minHeight: 44,
          borderColor: selected ? colors.brass : colors.lineStrong,
          backgroundColor: pressed ? colors.hover : selected ? colors.sunk : colors.panel,
        },
      ]}
    >
      <Text
        variant="smallStrong"
        numberOfLines={1}
        color={selected ? colors.brassHi : colors.inkSoft}
      >
        {label}
      </Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  picker: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    borderRadius: 13,
    minHeight: 48,
    paddingHorizontal: 8,
  },
})
