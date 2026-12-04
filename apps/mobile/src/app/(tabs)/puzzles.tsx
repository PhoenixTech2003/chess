import { DIFFICULTIES, PUZZLE_SECTIONS } from "@chess/core"
import type { PuzzleDifficulty } from "@chess/game"
import { router } from "expo-router"
import { useState } from "react"
import { Pressable, ScrollView, View } from "react-native"
import { Chip, Screen, Text } from "@/components/ui"
import { useOwnPuzzles, usePuzzleStats } from "@/data/hooks"
import { colors } from "@/theme"

export default function Puzzles() {
  const stats = usePuzzleStats()
  const mine = useOwnPuzzles().length
  const [difficulty, setDifficulty] = useState<PuzzleDifficulty>("normal")
  const open = (kind: string) =>
    router.push({ pathname: "/puzzles/[kind]", params: { kind, difficulty } })

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={{ gap: 18, paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
      >
        <Text variant="title">Puzzles</Text>
        <Text soft>
          {stats.solvedToday
            ? `${stats.solvedToday} solved today, streak ${stats.streak}. Swipe up for the next one.`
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
        {mine > 0 ? (
          <KindCard
            name="Your mistakes"
            about={`${mine} positions from your reviewed games where there was something better.`}
            highlight
            onPress={() => open("mine")}
          />
        ) : null}
        {PUZZLE_SECTIONS.map((section) => (
          <View key={section.title} style={{ gap: 10 }}>
            <Text variant="smallStrong" soft>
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

function KindCard({
  name,
  about,
  highlight,
  onPress,
}: {
  name: string
  about: string
  highlight?: boolean
  onPress: () => void
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        backgroundColor: pressed ? colors.hover : colors.well,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: highlight ? colors.brass : colors.line,
        padding: 14,
        gap: 2,
      })}
    >
      <Text variant="bodyStrong">{name}</Text>
      <Text variant="small" soft>
        {about}
      </Text>
    </Pressable>
  )
}
