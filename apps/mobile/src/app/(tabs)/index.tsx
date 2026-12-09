import {
  type DailyStreak,
  type IrisMood,
  type PuzzleStats,
  readPgn,
  strengthLabel,
} from "@chess/game"
import type { GameRow } from "@chess/sync"
import { useValue } from "@legendapp/state/react"
import { router } from "expo-router"
import { useMemo, useState } from "react"
import { Pressable, useWindowDimensions, View } from "react-native"
import Svg, { Rect } from "react-native-svg"
import { Icon } from "@/components/Icon"
import { Iris } from "@/components/Iris"
import { MiniBoard } from "@/components/MiniBoard"
import { Skeleton } from "@/components/Skeleton"
import { Screen, Text } from "@/components/ui"
import { opponentOf, RESULT_TEXT, resultFor } from "@/data/games"
import { useGames, useOwnPuzzles, usePuzzleStats, useStreaks } from "@/data/hooks"
import { settings$ } from "@/data/settings"
import { colors, fonts } from "@/theme"

const RESULT_COLOR = {
  won: colors.ok,
  lost: colors.danger,
  drawn: colors.inkSoft,
  unknown: colors.inkFaint,
} as const

export default function Home() {
  const games = useGames()
  const streaks = useStreaks()
  const stats = usePuzzleStats()
  const mistakes = useOwnPuzzles()
  const lastElo = useValue(settings$.lastElo)
  const { width } = useWindowDimensions()
  const recent = games?.slice(0, 3) ?? []
  const unreviewed = games?.filter((game) => game.accuracy === null).length ?? 0
  const greeting = irisGreeting(streaks.games, stats, mistakes.length)
  // The recent games' boards fill the row's width, unless the screen is too short for that.
  const [room, setRoom] = useState(0)
  const thumb = Math.max(
    48,
    Math.floor(Math.min((Math.min(width, 520) - 40 - 24) / 3, room ? room - 34 - 50 : Infinity)),
  )

  function quickGame() {
    router.push({
      pathname: "/game",
      params: { elo: String(lastElo), side: "random", time: "Untimed", game: String(Date.now()) },
    })
  }

  return (
    <Screen style={{ gap: 0 }}>
      <Wordmark />
      {/* One screen, no scrolling: everything above keeps its size and the recent games take
          whatever height is left. */}
      <View style={{ flex: 1, gap: 16, paddingTop: 14, paddingBottom: 12 }}>
        <View style={{ flexDirection: "row", gap: 14, alignItems: "center" }}>
          <Iris mood={greeting.mood} size={60} />
          <Text
            accessibilityLiveRegion="polite"
            numberOfLines={3}
            style={{ flex: 1, fontFamily: fonts.medium, fontSize: 18, lineHeight: 24 }}
          >
            {greeting.line}
          </Text>
        </View>

        <View style={{ gap: 10 }}>
          <StreakRow title="Games" streak={streaks.games} empty="Play a game to start one" />
          <StreakRow title="Puzzles" streak={streaks.puzzles} empty="Solve one to start one" />
        </View>

        <PuzzleCard mistakes={mistakes.length} fen={mistakes[0]?.startFen} />

        <Pressable
          accessibilityRole="button"
          accessibilityHint="Starts a game against Stockfish at your last strength"
          onPress={quickGame}
          style={({ pressed }) => ({
            backgroundColor: pressed ? colors.brassHi : colors.brass,
            borderRadius: 20,
            paddingVertical: 14,
            paddingHorizontal: 20,
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
          })}
        >
          <View style={{ flex: 1, gap: 2 }}>
            <Text color={colors.onBrass} style={{ fontFamily: fonts.heavy, fontSize: 21 }}>
              Play Stockfish
            </Text>
            <Text variant="small" color="#3b3524">
              {strengthLabel(lastElo)}, about {lastElo}. Iris watching.
            </Text>
          </View>
          <Icon name="forward" size={26} color={colors.onBrass} />
        </Pressable>

        <View
          style={{ flex: 1, gap: 10, minHeight: 0 }}
          onLayout={(event) => setRoom(event.nativeEvent.layout.height)}
        >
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
                accessibilityRole="link"
              >
                {unreviewed ? `${unreviewed} to review` : "See all"}
              </Text>
            ) : null}
          </View>
          {games === null ? (
            <View
              style={{ flexDirection: "row", gap: 12 }}
              accessible
              accessibilityLabel="Loading your games"
            >
              {[0, 1, 2].map((i) => (
                <View key={i} style={{ gap: 6 }}>
                  <Skeleton width={thumb} height={thumb} radius={Math.max(6, thumb / 14)} />
                  <Skeleton width={thumb * 0.7} height={12} />
                  <Skeleton width={thumb * 0.5} height={12} />
                </View>
              ))}
            </View>
          ) : recent.length ? (
            <View style={{ flexDirection: "row", gap: 12 }}>
              {recent.map((game) => (
                <RecentGame key={game.id} game={game} size={thumb} />
              ))}
            </View>
          ) : (
            <Text soft>
              Your games show up here once you’ve played one, or brought them in from chess.com.
            </Text>
          )}
        </View>
      </View>
    </Screen>
  )
}

/** The app's mark and name, as on desktop. */
function Wordmark() {
  return (
    <View
      accessibilityRole="header"
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        minHeight: 44,
        paddingBottom: 8,
        marginHorizontal: -20,
        paddingHorizontal: 20,
        borderBottomWidth: 1,
        borderColor: colors.line,
      }}
    >
      <Svg width={22} height={22} viewBox="0 0 24 24">
        <Rect x={0} y={0} width={12} height={12} fill={colors.brass} />
        <Rect x={12} y={12} width={12} height={12} fill={colors.brass} />
        <Rect x={12} y={0} width={12} height={12} fill={colors.lineStrong} />
        <Rect x={0} y={12} width={12} height={12} fill={colors.lineStrong} />
      </Svg>
      <Text style={{ fontFamily: fonts.heavy, fontSize: 20, letterSpacing: -0.2 }}>Chess</Text>
    </View>
  )
}

/** What Iris opens with: the games streak first, since that's the habit she's keeping. */
function irisGreeting(
  games: DailyStreak,
  puzzles: PuzzleStats,
  mistakes: number,
): { mood: IrisMood; line: string } {
  const hour = new Date().getHours()
  if (games.current >= 2 && !games.doneToday) {
    return {
      mood: "smug",
      line: `${games.current} days in a row. Play one today or it’s gone.`,
    }
  }
  if (games.doneToday && games.current >= 2) {
    return { mood: "impressed", line: `${games.current} days running. Look at you.` }
  }
  if (games.doneToday) {
    return mistakes
      ? { mood: "smug", line: "You played today. Want to fix one of your old mistakes?" }
      : { mood: "neutral", line: "You played today. A puzzle before you go?" }
  }
  if (puzzles.solvedToday) {
    return { mood: "neutral", line: "Puzzles done. Now play a real game." }
  }
  if (hour < 5) return { mood: "neutral", line: "Still up? One game, then bed." }
  if (hour < 12) return { mood: "neutral", line: "Morning. One game before the day starts?" }
  if (hour < 18) return { mood: "neutral", line: "Hey. Fancy a game?" }
  return { mood: "neutral", line: "Evening. Let’s play something." }
}

function StreakRow({
  title,
  streak,
  empty,
}: {
  title: string
  streak: DailyStreak
  empty: string
}) {
  const summary = streak.current
    ? `${streak.current}-day streak${streak.best > streak.current ? `, best ${streak.best}` : ""}`
    : empty
  return (
    <View
      accessible
      accessibilityLabel={`${title}: ${summary}`}
      style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
    >
      <View style={{ flex: 1, gap: 1 }}>
        <Text variant="bodyStrong">{title}</Text>
        <Text variant="small" soft numberOfLines={2}>
          {summary}
        </Text>
      </View>
      <View style={{ flexDirection: "row", gap: 5 }}>
        {streak.week.map((day, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: the seven days in order
          <View key={i} style={{ alignItems: "center", gap: 4 }}>
            <View
              style={{
                width: 24,
                height: 24,
                borderRadius: 12,
                backgroundColor: day.done ? colors.brass : "transparent",
                borderWidth: day.done ? 0 : 1.5,
                borderColor: day.today ? colors.brass : colors.lineStrong,
                borderStyle: day.today && !day.done ? "dashed" : "solid",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {day.done ? <Icon name="check" size={14} color={colors.onBrass} /> : null}
            </View>
            <Text
              variant="label"
              color={day.today ? colors.brass : colors.inkDim}
              style={{ fontSize: 11, lineHeight: 13 }}
            >
              {day.label}
            </Text>
          </View>
        ))}
      </View>
    </View>
  )
}

function PuzzleCard({ mistakes, fen }: { mistakes: number; fen: string | undefined }) {
  const kind = mistakes ? "mine" : "mix"
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ pathname: "/puzzles/[kind]", params: { kind } })}
      style={({ pressed }) => ({
        backgroundColor: pressed ? colors.hover : colors.panel,
        borderRadius: 20,
        padding: 12,
        flexDirection: "row",
        alignItems: "center",
        gap: 14,
      })}
    >
      {fen ? <MiniBoard fen={fen} size={92} label="A position from one of your games" /> : null}
      <View style={{ flex: 1, gap: 4, paddingVertical: fen ? 0 : 4 }}>
        <Text style={{ fontFamily: fonts.bold, fontSize: 17, lineHeight: 22 }}>
          {mistakes ? "Fix your mistakes" : "Today’s puzzles"}
        </Text>
        <Text variant="small" color={colors.inkSoft} numberOfLines={2}>
          {mistakes
            ? `${mistakes} positions from your games where there was something better.`
            : "They keep coming. Swipe up for the next one."}
        </Text>
        <View
          style={{
            marginTop: 2,
            alignSelf: "flex-start",
            minHeight: 36,
            paddingHorizontal: 16,
            borderRadius: 20,
            borderWidth: 1.5,
            borderColor: colors.brass,
            justifyContent: "center",
          }}
        >
          <Text variant="smallStrong" color={colors.brass}>
            Solve it
          </Text>
        </View>
      </View>
    </Pressable>
  )
}

function RecentGame({ game, size }: { game: GameRow; size: number }) {
  const fen = useMemo(() => readPgn(game.pgn)?.chess.fen() ?? null, [game.pgn])
  const result = resultFor(game)
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${RESULT_TEXT[result]} against ${opponentOf(game)}`}
      onPress={() => router.push({ pathname: "/games/[id]", params: { id: game.id } })}
      style={({ pressed }) => ({ width: size, gap: 6, opacity: pressed ? 0.8 : 1 })}
    >
      {fen ? (
        <MiniBoard fen={fen} size={size} flipped={game.player === "b"} label="Final position" />
      ) : (
        <View
          style={{ width: size, height: size, borderRadius: 10, backgroundColor: colors.well }}
        />
      )}
      <View>
        <Text variant="smallStrong" color={RESULT_COLOR[result]}>
          {RESULT_TEXT[result]}
        </Text>
        <Text variant="label" soft numberOfLines={1} style={{ fontSize: 12 }}>
          {opponentOf(game)}
        </Text>
      </View>
    </Pressable>
  )
}
