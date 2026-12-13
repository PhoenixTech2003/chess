import type { GameRow } from "@chess/sync"
import { useValue } from "@legendapp/state/react"
import { router } from "expo-router"
import { useState } from "react"
import { TextInput, View } from "react-native"
import { GameCard } from "@/components/GameCard"
import { Sheet } from "@/components/Sheet"
import { GameListSkeleton } from "@/components/Skeleton"
import { Stockfish } from "@/components/Stockfish"
import { ChipRow, SearchField, TabScreen } from "@/components/TabScreen"
import { Button, Chip, Text } from "@/components/ui"
import { importChessCom } from "@/data/games"
import { useGames } from "@/data/hooks"
import { settings$ } from "@/data/settings"
import { colors, fonts } from "@/theme"

const FILTERS: { id: string; label: string; keep: (game: GameRow) => boolean }[] = [
  { id: "all", label: "All", keep: () => true },
  { id: "review", label: "Not reviewed", keep: (game) => game.accuracy === null },
  { id: "here", label: "Played here", keep: (game) => game.source === "here" },
  { id: "chesscom", label: "chess.com", keep: (game) => game.source === "chesscom" },
  { id: "pgn", label: "PGN", keep: (game) => game.source === "pgn" },
]

export default function Games() {
  const games = useGames()
  const [filter, setFilter] = useState("all")
  const [query, setQuery] = useState("")
  const [importing, setImporting] = useState(false)
  const keep = FILTERS.find((item) => item.id === filter)?.keep ?? (() => true)
  const words = query.trim().toLowerCase()
  const shown =
    games?.filter(
      (game) =>
        keep(game) &&
        (!words ||
          `${game.white} ${game.black} ${game.opening ?? ""}`.toLowerCase().includes(words)),
    ) ?? []

  return (
    <>
      <TabScreen
        title="Games"
        actions={
          games?.length ? (
            <Button
              small
              kind="secondary"
              icon="download"
              title="Import"
              onPress={() => setImporting(true)}
            />
          ) : null
        }
        toolbar={
          games?.length ? (
            <>
              <SearchField
                value={query}
                onChange={setQuery}
                placeholder="Search players or openings"
              />
              <ChipRow>
                {FILTERS.map((item) => (
                  <Chip
                    key={item.id}
                    label={item.label}
                    selected={filter === item.id}
                    onPress={() => setFilter(item.id)}
                  />
                ))}
              </ChipRow>
            </>
          ) : null
        }
        list={{
          data: games === null ? [] : shown,
          keyExtractor: (game) => game.id,
          renderItem: ({ item }) => <GameCard game={item} />,
          ListEmptyComponent:
            games === null ? (
              <GameListSkeleton />
            ) : !games.length ? (
              <View style={{ gap: 14, paddingVertical: 32, alignItems: "center" }}>
                <Stockfish size={72} />
                <Text variant="heading">Your game library</Text>
                <Text soft style={{ textAlign: "center", maxWidth: 310 }}>
                  Play a game or import one from chess.com to replay moves and review mistakes.
                </Text>
                <Button
                  title="Start a game"
                  icon="play"
                  style={{ alignSelf: "stretch", marginTop: 10 }}
                  onPress={() => router.navigate("/")}
                />
                <Button
                  title="Import from chess.com"
                  kind="secondary"
                  style={{ alignSelf: "stretch" }}
                  onPress={() => setImporting(true)}
                />
              </View>
            ) : (
              <Text soft>
                {words ? `No games match “${query.trim()}”.` : "No games here. Try another filter."}
              </Text>
            ),
        }}
      />
      <ImportSheet open={importing} onClose={() => setImporting(false)} />
    </>
  )
}

const RANGES = [
  { months: 1, label: "This month" },
  { months: 3, label: "3 months" },
  { months: 12, label: "A year" },
  { months: null, label: "Everything" },
]

function ImportSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const saved = useValue(settings$.chessComUser)
  const [user, setUser] = useState(saved ?? "")
  const [months, setMonths] = useState<number | null>(3)
  const [progress, setProgress] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const busy = progress !== null

  async function run() {
    setMessage(null)
    setProgress("Asking chess.com…")
    try {
      const { added } = await importChessCom(user, months, setProgress)
      setMessage(
        added
          ? `Added ${added} game${added === 1 ? "" : "s"}.`
          : "No new games. You’re up to date.",
      )
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error))
    } finally {
      setProgress(null)
    }
  }

  return (
    <Sheet open={open} onClose={() => !busy && onClose()}>
      <Text variant="heading">Import from chess.com</Text>
      <Text soft>Your public games, newest first. Games you already have are skipped.</Text>
      <TextInput
        value={user}
        onChangeText={setUser}
        placeholder="chess.com username"
        placeholderTextColor={colors.inkDim}
        autoCapitalize="none"
        autoCorrect={false}
        editable={!busy}
        returnKeyType="go"
        onSubmitEditing={() => user.trim() && void run()}
        style={{
          minHeight: 52,
          borderRadius: 12,
          borderWidth: 1,
          borderColor: colors.lineStrong,
          backgroundColor: colors.sunk,
          paddingHorizontal: 14,
          color: colors.ink,
          fontFamily: fonts.regular,
          fontSize: 16,
        }}
      />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {RANGES.map((range) => (
          <Chip
            key={range.label}
            label={range.label}
            selected={months === range.months}
            onPress={() => setMonths(range.months)}
          />
        ))}
      </View>
      {progress || message ? (
        <Text variant="small" color={progress ? colors.inkSoft : colors.ink}>
          {progress ?? message}
        </Text>
      ) : null}
      <Button
        title={busy ? "Importing…" : "Import"}
        loading={busy}
        disabled={!user.trim()}
        onPress={() => void run()}
      />
    </Sheet>
  )
}
