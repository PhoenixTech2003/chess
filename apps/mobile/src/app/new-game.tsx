import type { Side } from "@chess/core"
import { STRENGTH_PRESETS, TIME_CONTROLS, type TimeControlId } from "@chess/game"
import { useValue } from "@legendapp/state/react"
import { router } from "expo-router"
import { useState } from "react"
import { ScrollView, View } from "react-native"
import { Button, Chip, Text } from "@/components/ui"
import { settings$ } from "@/data/settings"
import { colors } from "@/theme"

const SIDES: { value: Side; label: string }[] = [
  { value: "white", label: "White" },
  { value: "random", label: "Random" },
  { value: "black", label: "Black" },
]

/** Choosing how Stockfish plays: a sheet over the tabs. */
export default function NewGame() {
  const lastElo = useValue(settings$.lastElo)
  const [elo, setElo] = useState(lastElo)
  const [side, setSide] = useState<Side>("white")
  const [time, setTime] = useState<TimeControlId>("Untimed")

  function start() {
    settings$.lastElo.set(elo)
    router.replace({
      pathname: "/game",
      params: { elo: String(elo), side, time, game: String(Date.now()) },
    })
  }

  return (
    <ScrollView
      style={{ backgroundColor: colors.panel }}
      contentContainerStyle={{ padding: 20, paddingTop: 28, gap: 22 }}
    >
      <Text variant="title">New game</Text>
      <Section title="Stockfish plays like">
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {STRENGTH_PRESETS.map((preset) => (
            <Chip
              key={preset.elo}
              label={preset.name}
              selected={elo === preset.elo}
              onPress={() => setElo(preset.elo)}
            />
          ))}
        </View>
        <Text variant="small" soft>
          {STRENGTH_PRESETS.find((preset) => preset.elo === elo)
            ? `Rated about ${elo}.`
            : `Rated about ${elo}, from your last game.`}
        </Text>
      </Section>
      <Section title="You play">
        <View style={{ flexDirection: "row", gap: 8 }}>
          {SIDES.map((item) => (
            <Chip
              key={item.value}
              label={item.label}
              selected={side === item.value}
              onPress={() => setSide(item.value)}
            />
          ))}
        </View>
      </Section>
      <Section title="Clock">
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {TIME_CONTROLS.map((item) => (
            <Chip key={item} label={item} selected={time === item} onPress={() => setTime(item)} />
          ))}
        </View>
      </Section>
      <Button title="Play" onPress={start} />
    </ScrollView>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 10 }}>
      <Text variant="smallStrong" soft>
        {title}
      </Text>
      {children}
    </View>
  )
}
