import { readPgn } from "@chess/game"
import type { GameRow } from "@chess/sync"
import { router } from "expo-router"
import { useMemo } from "react"
import { Pressable, View } from "react-native"
import { opponentOf, RESULT_TEXT, resultFor, shortDate } from "@/data/games"
import { colors } from "@/theme"
import { Icon } from "./Icon"
import { MiniBoard } from "./MiniBoard"
import { Text } from "./ui"

const RESULT_COLOR = {
  won: colors.ok,
  lost: colors.danger,
  drawn: colors.inkSoft,
  unknown: colors.inkFaint,
} as const

const SOURCE = { here: "Played here", chesscom: "chess.com", pgn: "PGN" } as const

export function GameCard({ game }: { game: GameRow }) {
  const fen = useMemo(() => readPgn(game.pgn)?.chess.fen(), [game.pgn])
  const result = resultFor(game)
  const blunders = game.misses?.filter((miss) => miss.rating === "blunder").length ?? 0
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint="Opens the game's review"
      onPress={() => router.push({ pathname: "/games/[id]", params: { id: game.id } })}
      style={({ pressed }) => ({
        backgroundColor: pressed ? colors.hover : colors.well,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: colors.line,
        padding: 10,
        flexDirection: "row",
        alignItems: "center",
        gap: 9,
      })}
    >
      {fen && (
        <MiniBoard fen={fen} label="Final position" size={64} flipped={game.player === "b"} />
      )}
      <View style={{ flex: 1, gap: 2 }}>
        <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8 }}>
          <Text variant="bodyStrong" numberOfLines={1} style={{ flexShrink: 1 }}>
            {opponentOf(game)}
          </Text>
          <Text variant="label" color={RESULT_COLOR[result]}>
            {RESULT_TEXT[result]}
          </Text>
        </View>
        <Text variant="small" soft numberOfLines={1}>
          {game.opening ?? "Unknown opening"} · {game.moves} moves
        </Text>
        <Text variant="label" soft numberOfLines={1}>
          {SOURCE[game.source]} · {shortDate(game.playedAt)}
        </Text>
      </View>
      <View style={{ alignItems: "flex-end", gap: 2 }}>
        {game.accuracy !== null ? (
          <>
            <Text variant="heading">{Math.round(game.accuracy)}%</Text>
            <Text variant="label" color={blunders ? colors.danger : colors.inkFaint}>
              {blunders ? `${blunders} blunder${blunders === 1 ? "" : "s"}` : "accuracy"}
            </Text>
          </>
        ) : (
          <Text variant="label" color={colors.brass}>
            Review
          </Text>
        )}
      </View>
      <Icon name="forward" size={18} color={colors.inkDim} />
    </Pressable>
  )
}
