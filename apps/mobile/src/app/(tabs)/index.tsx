import { strengthLabel } from "@chess/game"
import { useValue } from "@legendapp/state/react"
import { router } from "expo-router"
import { ScrollView, View } from "react-native"
import { GameCard } from "@/components/GameCard"
import { IrisSays } from "@/components/Iris"
import { Button, Card, Screen, Text } from "@/components/ui"
import { useAuth, useGames, useOwnPuzzles, usePuzzleStats } from "@/data/hooks"
import { settings$ } from "@/data/settings"
import { colors } from "@/theme"

function greeting(): string {
  const hour = new Date().getHours()
  if (hour < 5) return "Still up? One game, then bed."
  if (hour < 12) return "Morning. Want a game before the day starts?"
  if (hour < 18) return "Hey. Fancy a game?"
  return "Evening. Let’s play something."
}

export default function Home() {
  const games = useGames()
  const stats = usePuzzleStats()
  const mistakes = useOwnPuzzles().length
  const lastElo = useValue(settings$.lastElo)
  const { user } = useAuth()
  const recent = games?.slice(0, 3) ?? []
  const unreviewed = games?.filter((game) => game.accuracy === null).length ?? 0
  const name = user?.name?.split(" ")[0]

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={{ gap: 18, paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
      >
        <Text variant="display">{name ? `Hi, ${name}` : "Chess"}</Text>
        <IrisSays mood="neutral" line={greeting()} />

        <Card>
          <Text variant="heading">Play Stockfish</Text>
          <Text soft>
            Pick up where you left off: {strengthLabel(lastElo)}, rated about {lastElo}.
          </Text>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Button
              title="Quick game"
              style={{ flex: 1 }}
              onPress={() =>
                router.push({
                  pathname: "/game",
                  params: {
                    elo: String(lastElo),
                    side: "random",
                    time: "Untimed",
                    game: String(Date.now()),
                  },
                })
              }
            />
            <Button title="Choose" kind="secondary" onPress={() => router.push("/new-game")} />
          </View>
        </Card>

        <View style={{ flexDirection: "row", gap: 10 }}>
          <Stat value={stats.solvedToday} label="puzzles today" />
          <Stat value={stats.streak} label="streak" />
          <Stat value={games?.length ?? 0} label="games" />
        </View>

        {mistakes > 0 ? (
          <Card>
            <Text variant="heading">Your mistakes, as puzzles</Text>
            <Text soft>{mistakes} positions from your games where there was something better.</Text>
            <Button
              title="Practise them"
              kind="secondary"
              onPress={() => router.push({ pathname: "/puzzles/[kind]", params: { kind: "mine" } })}
            />
          </Card>
        ) : null}

        <View style={{ gap: 10 }}>
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "baseline",
            }}
          >
            <Text variant="heading">Recent games</Text>
            {games?.length ? (
              <Text
                variant="smallStrong"
                color={colors.brass}
                onPress={() => router.navigate("/games")}
              >
                {unreviewed ? `${unreviewed} to review` : "See all"}
              </Text>
            ) : null}
          </View>
          {recent.length ? (
            recent.map((game) => <GameCard key={game.id} game={game} />)
          ) : (
            <Text soft>
              Your games show up here once you’ve played one, or brought them in from chess.com.
            </Text>
          )}
        </View>
      </ScrollView>
    </Screen>
  )
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: colors.well,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: colors.line,
        padding: 12,
        alignItems: "center",
      }}
    >
      <Text variant="title">{value}</Text>
      <Text variant="label" soft>
        {label}
      </Text>
    </View>
  )
}
