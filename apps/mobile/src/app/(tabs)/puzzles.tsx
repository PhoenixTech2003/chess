import { DIFFICULTIES, PUZZLE_SECTIONS } from "@chess/core"
import type { PuzzleDifficulty } from "@chess/game"
import { router } from "expo-router"
import { useState } from "react"
import { Pressable, ScrollView, View } from "react-native"
import { Icon } from "@/components/Icon"
import { MiniBoard } from "@/components/MiniBoard"
import { Chip, Screen, Text } from "@/components/ui"
import { useOwnPuzzles, usePuzzleStats, useStreaks } from "@/data/hooks"
import { colors, fonts } from "@/theme"

export default function Puzzles() {
  const stats = usePuzzleStats()
  const mine = useOwnPuzzles()
  const streaks = useStreaks()
  const [difficulty, setDifficulty] = useState<PuzzleDifficulty>("normal")
  const open = (kind: string) =>
    router.push({ pathname: "/puzzles/[kind]", params: { kind, difficulty } })

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={{ gap: 18, paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between" }}
        >
          <Text variant="title">Puzzles</Text>
          {streaks.puzzles.current > 0 ? (
            <View style={{ alignItems: "flex-end" }}>
              <Text
                style={{ fontFamily: fonts.heavy, fontSize: 30, lineHeight: 32 }}
                color={colors.brass}
              >
                {streaks.puzzles.current}
              </Text>
              <Text variant="small" soft>
                {streaks.puzzles.current === 1 ? "day" : "days"} in a row
              </Text>
            </View>
          ) : null}
        </View>
        <Text soft>
          {stats.solvedToday
            ? `${stats.solvedToday} solved today. Swipe up for the next one.`
            : "Pick a kind and they keep coming. Swipe up for the next one, down to go back."}
        </Text>
        <View style={{ flexDirection: "row", gap: 8 }}>
          {DIFFICULTIES.map((item) => (
            <Chip
              key={item.value}
              label={item.name}
              selected={difficulty === item.value}
              onPress={() => setDifficulty(item.value)}
            />
          ))}
        </View>
        {mine.length > 0 ? (
          <MistakesCard fens={mine.map((p) => p.startFen)} onPress={() => open("mine")} />
        ) : null}
        {PUZZLE_SECTIONS.map((section) => (
          <View
            key={section.title}
            style={{
              backgroundColor: colors.panel,
              borderRadius: 18,
              paddingHorizontal: 16,
              paddingTop: 14,
              paddingBottom: 4,
            }}
          >
            <Text variant="smallStrong" soft style={{ marginBottom: 4 }}>
              {section.title}
            </Text>
            {section.kinds.map((kind) => (
              <KindCard
                key={kind.value}
                name={kind.name}
                about={kind.about}
                onPress={() => open(kind.value)}
              />
            ))}
          </View>
        ))}
      </ScrollView>
    </Screen>
  )
}

/** Positions from the person's own games, fanned like cards, with the way in. */
function MistakesCard({ fens, onPress }: { fens: string[]; onPress: () => void }) {
  const shown = fens.slice(0, 3)
  const tilt = ["-8deg", "0deg", "8deg"]
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Fix your mistakes: ${fens.length} positions from your games`}
      onPress={onPress}
      style={({ pressed }) => ({
        backgroundColor: pressed ? colors.hover : colors.panel,
        borderRadius: 22,
        padding: 18,
        gap: 14,
      })}
    >
      <View style={{ flexDirection: "row", justifyContent: "center", height: 108, paddingTop: 6 }}>
        {shown.map((fen, i) => (
          <View
            // biome-ignore lint/suspicious/noArrayIndexKey: fixed positions in the fan
            key={i}
            style={{
              marginHorizontal: -10,
              zIndex: i === 1 ? 2 : 1,
              transform: [
                { rotate: tilt[shown.length === 1 ? 1 : i] ?? "0deg" },
                { translateY: i === 1 ? -4 : 4 },
              ],
            }}
          >
            <MiniBoard fen={fen} size={i === 1 ? 100 : 92} label="" />
          </View>
        ))}
      </View>
      <View style={{ gap: 2 }}>
        <Text variant="bodyStrong">
          {fens.length} {fens.length === 1 ? "mistake" : "mistakes"} from your games
        </Text>
        <Text variant="small" soft>
          Each one is a moment you had something better. Find it this time.
        </Text>
      </View>
      <View
        style={{
          minHeight: 48,
          borderRadius: 14,
          backgroundColor: colors.brass,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Text variant="bodyStrong" color={colors.onBrass}>
          Fix them
        </Text>
      </View>
    </Pressable>
  )
}

function KindCard({ name, about, onPress }: { name: string; about: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        minHeight: 56,
        paddingVertical: 10,
        borderTopWidth: 1,
        borderColor: colors.line,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="bodyStrong">{name}</Text>
        <Text variant="small" soft>
          {about}
        </Text>
      </View>
      <Icon name="forward" size={18} color={colors.inkDim} />
    </Pressable>
  )
}
