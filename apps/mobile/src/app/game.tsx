import { type GameSetup, type Side, useChessGame } from "@chess/core"
import {
  clampElo,
  formatClock,
  gameFromPgn,
  type Outcome,
  outcomeTitle,
  TIME_CONTROLS,
} from "@chess/game"
import { useValue } from "@legendapp/state/react"
import type { Color, PieceSymbol } from "chess.js"
import { randomUUID } from "expo-crypto"
import * as Haptics from "expo-haptics"
import { router, useLocalSearchParams } from "expo-router"
import { type ComponentRef, useEffect, useRef, useState } from "react"
import { Alert, Pressable, ScrollView, View } from "react-native"
import { Board } from "@/components/Board"
import { IrisSays } from "@/components/Iris"
import { Sheet } from "@/components/Sheet"
import { Button, IconButton, Screen, Text } from "@/components/ui"
import { useBoardSize } from "@/components/useBoardSize"
import { library } from "@/data/library"
import { settings$ } from "@/data/settings"
import { playEngine } from "@/engine/engine"
import { colors, fonts } from "@/theme"

function readSetup(params: Record<string, string | string[] | undefined>): GameSetup {
  const one = (key: string) => {
    const value = params[key]
    return Array.isArray(value) ? value[0] : value
  }
  const side = (["white", "random", "black"] as const).find((item) => item === one("side"))
  const time = TIME_CONTROLS.find((item) => item === one("time"))
  return {
    elo: clampElo(Number(one("elo")) || 1500),
    side: (side ?? "white") as Side,
    time: time ?? "Untimed",
    game: Number(one("game")) || 0,
  }
}

const PROMOTIONS: PieceSymbol[] = ["q", "r", "b", "n"]
const PROMOTION_NAMES: Record<string, string> = { q: "Queen", r: "Rook", b: "Bishop", n: "Knight" }

export default function GameScreen() {
  const params = useLocalSearchParams()
  const [setup] = useState(() => readSetup(params))
  const pace = useValue(settings$.pace)
  const haptics = useValue(settings$.haptics)
  const showTargets = useValue(settings$.showTargets)
  const game = useChessGame(setup, pace, playEngine)
  const [flipped, setFlipped] = useState(false)
  const size = useBoardSize(320)
  const savedId = useSaveWhenOver(game.outcome, game.moves.length, game.pgn, game.player)
  const orientation: Color = flipped ? (game.player === "w" ? "b" : "w") : game.player

  const moveCount = game.moves.length
  useEffect(() => {
    if (moveCount && haptics) void Haptics.selectionAsync()
  }, [moveCount, haptics])

  const engineSide: Color = game.player === "w" ? "b" : "w"
  const status = game.engineError
    ? game.engineError
    : !game.ready
      ? "Waking Stockfish up…"
      : game.thinking
        ? "Stockfish is thinking…"
        : game.turn === game.player
          ? "Your move."
          : ""

  function leave() {
    if (game.outcome || moveCount === 0) return router.back()
    Alert.alert("Leave this game?", "It won’t be saved.", [
      { text: "Keep playing", style: "cancel" },
      { text: "Leave", style: "destructive", onPress: () => router.back() },
    ])
  }

  function resign() {
    Alert.alert("Resign?", "Stockfish wins this one.", [
      { text: "Keep playing", style: "cancel" },
      { text: "Resign", style: "destructive", onPress: game.resign },
    ])
  }

  return (
    <Screen edges={["top", "bottom"]} style={{ paddingHorizontal: 12, gap: 10 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
        <IconButton name="back" label="Leave the game" onPress={leave} plain />
        <Text variant="heading" style={{ flex: 1 }} numberOfLines={1}>
          Stockfish, {game.strength}
        </Text>
      </View>
      <PlayerRow
        name="Stockfish"
        detail={game.thinking ? "Thinking…" : game.strength}
        readClock={game.control ? () => game.clockFor(engineSide) ?? 0 : null}
        active={game.turn === engineSide && !game.outcome}
      />
      <View style={{ alignItems: "center" }}>
        <Board
          size={size}
          pieces={game.pieces}
          orientation={orientation}
          selected={game.selected}
          targets={showTargets ? game.targets : []}
          lastMove={game.lastMove}
          check={game.check}
          droppedId={game.droppedId}
          canDrag={(piece) => game.canPlay && piece.color === game.player}
          onSquarePress={game.pressSquare}
          onPieceDrop={game.dropPiece}
        />
      </View>
      <PlayerRow
        name="You"
        detail={game.player === "w" ? "White" : "Black"}
        readClock={game.control ? () => game.clockFor(game.player) ?? 0 : null}
        active={game.turn === game.player && !game.outcome}
      />
      <MoveStrip moves={game.moves.map((move) => move.san)} />
      {game.outcome ? (
        <ResultCard
          outcome={game.outcome}
          player={game.player}
          savedId={savedId}
          again={() =>
            router.replace({
              pathname: "/game",
              params: { ...params, game: String(Date.now()) },
            })
          }
        />
      ) : (
        <>
          <Text soft variant="small" style={{ textAlign: "center", minHeight: 20 }}>
            {status}
          </Text>
          <View style={{ flexDirection: "row", gap: 8, justifyContent: "center" }}>
            <Button
              small
              kind="secondary"
              icon="undo"
              title="Take back"
              disabled={!game.canTakeBack}
              onPress={game.takeBack}
            />
            <Button
              small
              kind="secondary"
              icon="flip"
              title="Flip"
              onPress={() => setFlipped(!flipped)}
            />
            <Button small kind="secondary" icon="flag" title="Resign" onPress={resign} />
          </View>
        </>
      )}
      <Sheet open={!!game.promotion} onClose={() => game.promote(null)}>
        <Text variant="heading">Promote to</Text>
        <View style={{ flexDirection: "row", gap: 10 }}>
          {PROMOTIONS.map((piece) => (
            <Pressable
              key={piece}
              accessibilityRole="button"
              accessibilityLabel={PROMOTION_NAMES[piece]}
              onPress={() => game.promote(piece)}
              style={({ pressed }) => ({
                flex: 1,
                aspectRatio: 1,
                borderRadius: 14,
                backgroundColor: pressed ? colors.hover : colors.well,
                alignItems: "center",
                justifyContent: "center",
              })}
            >
              <Text style={{ fontFamily: fonts.pieces, fontSize: 44, lineHeight: 56 }}>
                {{ q: "♛︎", r: "♜︎", b: "♝︎", n: "♞︎" }[piece as "q"]}
              </Text>
            </Pressable>
          ))}
        </View>
      </Sheet>
    </Screen>
  )
}

/** Saves a finished game to the library once; returns its id. */
function useSaveWhenOver(
  outcome: Outcome | null,
  moves: number,
  pgn: () => string,
  player: Color,
): string | null {
  const [savedId, setSavedId] = useState<string | null>(null)
  const saved = useRef(false)
  useEffect(() => {
    if (!outcome || saved.current || moves < 2) return
    saved.current = true
    const info = gameFromPgn({
      pgn: pgn(),
      source: "here",
      key: `here:${randomUUID()}`,
      player,
      playedAt: Date.now(),
    })
    if (info) setSavedId(library.addGames([info]).added[0] ?? null)
  }, [outcome, moves, pgn, player])
  return savedId
}

function PlayerRow({
  name,
  detail,
  readClock,
  active,
}: {
  name: string
  detail: string
  /** Null when untimed. The clock redraws itself, so the board doesn't re-render as it ticks. */
  readClock: (() => number) | null
  active: boolean
}) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 4 }}>
      <View style={{ flex: 1 }}>
        <Text variant="bodyStrong">{name}</Text>
        <Text variant="small" soft>
          {detail}
        </Text>
      </View>
      {readClock ? <Clock read={readClock} active={active} /> : null}
    </View>
  )
}

function Clock({ read, active }: { read: () => number; active: boolean }) {
  const [, redraw] = useState(0)
  useEffect(() => {
    if (!active) return
    const id = setInterval(() => redraw((n) => n + 1), 100)
    return () => clearInterval(id)
  }, [active])
  return (
    <View
      style={{
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 10,
        backgroundColor: active ? colors.ink : colors.panel,
      }}
    >
      <Text
        style={{ fontFamily: fonts.bold, fontSize: 20, fontVariant: ["tabular-nums"] }}
        color={active ? colors.ground : colors.inkSoft}
      >
        {formatClock(Math.max(0, read()))}
      </Text>
    </View>
  )
}

function MoveStrip({ moves }: { moves: string[] }) {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null)
  return (
    <ScrollView
      ref={scroll}
      horizontal
      showsHorizontalScrollIndicator={false}
      onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}
      style={{ flexGrow: 0 }}
      contentContainerStyle={{ gap: 6, paddingHorizontal: 4, minHeight: 30, alignItems: "center" }}
    >
      {moves.length === 0 ? (
        <Text variant="small" soft>
          No moves yet.
        </Text>
      ) : (
        moves.map((san, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: a move's place is its identity
          <Text key={index} variant="small" color={index % 2 ? colors.inkSoft : colors.ink}>
            {index % 2 === 0 ? `${index / 2 + 1}. ` : ""}
            {san}
          </Text>
        ))
      )}
    </ScrollView>
  )
}

function ResultCard({
  outcome,
  player,
  savedId,
  again,
}: {
  outcome: Outcome
  player: Color
  savedId: string | null
  again: () => void
}) {
  const won = outcome.winner === player
  const drawn = outcome.winner === null
  return (
    <View style={{ gap: 12 }}>
      <IrisSays
        mood={won ? "impressed" : drawn ? "neutral" : "disappointed"}
        line={
          won
            ? `${outcomeTitle(outcome)}. You *won*. Okay, I’m impressed.`
            : drawn
              ? `${outcomeTitle(outcome)}. A draw. Not bad.`
              : `${outcomeTitle(outcome)}. Stockfish got this one. Want to see where it turned?`
        }
      />
      <View style={{ flexDirection: "row", gap: 8 }}>
        {savedId ? (
          <Button
            title="Review"
            icon="eye"
            style={{ flex: 1 }}
            onPress={() => router.replace({ pathname: "/games/[id]", params: { id: savedId } })}
          />
        ) : null}
        <Button title="Play again" kind="secondary" style={{ flex: 1 }} onPress={again} />
      </View>
    </View>
  )
}
