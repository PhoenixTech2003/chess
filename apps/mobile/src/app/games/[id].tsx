import {
  betterMove,
  evalText,
  type Frame,
  framesOf,
  type GameReview,
  type MoveRating,
  mistakePlies,
  RATING_COLORS,
  RATING_TEXT,
  winPercent,
} from "@chess/game"
import type { Color } from "chess.js"
import { router, useLocalSearchParams } from "expo-router"
import { type ComponentRef, useEffect, useMemo, useRef, useState } from "react"
import { Alert, Pressable, ScrollView, useWindowDimensions, View } from "react-native"
import Svg, { Circle, Line, Polygon } from "react-native-svg"
import { Board } from "@/components/Board"
import { BoardLayout, BoardSpace, useBoardLayout } from "@/components/BoardSpace"
import { BottomBar } from "@/components/BottomBar"
import { IrisSays } from "@/components/Iris"
import { MoveTable } from "@/components/MoveTable"
import { Sheet } from "@/components/Sheet"
import { Skeleton } from "@/components/Skeleton"
import { ThemeMenu } from "@/components/ThemeMenu"
import { Button, IconButton, Screen, Text } from "@/components/ui"
import { useBoardSounds } from "@/components/useBoardSounds"
import { useReviewIris } from "@/components/useReviewIris"
import { gameTitle, opponentOf, resultText } from "@/data/games"
import { useGame, useLibraryLoaded, useReview } from "@/data/hooks"
import { library } from "@/data/library"
import { reviewPgn } from "@/engine/engine"
import { colors, fonts } from "@/theme"

export default function ReviewScreen() {
  const { wide } = useBoardLayout()
  const { id } = useLocalSearchParams<{ id: string }>()
  const game = useGame(id)
  const loaded = useLibraryLoaded()
  const review = useReview(id)
  const pgn = game?.pgn
  const frames = useMemo(() => (pgn ? framesOf(pgn) : []), [pgn])
  const [ply, setPly] = useState(0)
  const [menu, setMenu] = useState(false)
  const [report, setReport] = useState(false)
  const last = frames.length - 1
  const { playMove } = useBoardSounds()
  const previousPly = useRef(ply)
  useEffect(() => {
    const move = frames[ply]?.move
    if (move && ply > previousPly.current) playMove(move)
    previousPly.current = ply
  }, [ply, frames, playMove])
  const iris = useReviewIris(review, frames, ply, game?.player ?? "w", "Tap Next mistake")

  if (!game && !loaded) {
    return (
      <Screen edges={["top", "bottom"]} style={{ paddingHorizontal: 12, paddingTop: 4, gap: 10 }}>
        <IconButton name="back" label="Back" onPress={() => router.back()} plain />
        <View accessible accessibilityLabel="Loading the game" style={{ gap: 10, flex: 1 }}>
          <Skeleton width="60%" height={30} />
          <View style={{ marginHorizontal: -12 }}>
            <Skeleton height={220} radius={0} />
          </View>
          <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
            <Skeleton width={44} height={44} radius={22} />
            <View style={{ flex: 1 }}>
              <Skeleton height={64} radius={16} />
            </View>
          </View>
        </View>
      </Screen>
    )
  }

  if (!game) {
    return (
      <Screen>
        <IconButton name="back" label="Back" onPress={() => router.back()} plain />
        <Text soft>This game isn’t here any more.</Text>
      </Screen>
    )
  }

  const frame = frames[ply] ?? frames[0]
  const player: Color = game.player ?? "w"
  const reviewed = review?.moves[ply - 1]
  const arrow = betterMove(review, ply)
  const mistakes = mistakePlies(review, player)
  const nextMistake = mistakes.find((at) => at > ply) ?? mistakes[0]

  function remove() {
    Alert.alert("Delete this game?", "It’s removed from your library on every device.", [
      { text: "Keep it", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          library.deleteGame(id)
          router.back()
        },
      },
    ])
  }

  const other: Color = player === "w" ? "b" : "w"

  return (
    <Screen
      edges={["top", "bottom", "left", "right"]}
      style={{
        paddingHorizontal: 12,
        paddingVertical: wide ? 8 : 0,
        paddingTop: wide ? 8 : 4,
        gap: 0,
      }}
    >
      <BoardLayout
        before={
          <>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
              <IconButton name="back" label="Back" onPress={() => router.back()} plain />
              <Text variant="small" soft numberOfLines={1} style={{ flex: 1 }}>
                {gameTitle(game)}
              </Text>
              <ThemeMenu />
            </View>
            <View
              style={{
                flexDirection: "row",
                alignItems: "flex-end",
                justifyContent: "space-between",
                gap: 12,
                paddingHorizontal: 4,
              }}
            >
              <Text
                style={{ fontFamily: fonts.heavy, fontSize: 30, lineHeight: 34, flexShrink: 1 }}
              >
                {resultText(game)}
              </Text>
              {review ? (
                <View style={{ flexDirection: "row", gap: 16 }}>
                  {(game.player ? [player, other] : (["w", "b"] as const)).map((side) => (
                    <View key={side} style={{ alignItems: "flex-end" }}>
                      <Text
                        style={{ fontFamily: fonts.heavy, fontSize: 22, lineHeight: 26 }}
                        color={side === player && game.player ? colors.brass : colors.ink}
                      >
                        {Math.round(review.accuracy[side])}%
                      </Text>
                      <Text variant="small" soft>
                        {game.player
                          ? side === player
                            ? "you"
                            : opponentOf(game)
                          : side === "w"
                            ? "White"
                            : "Black"}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : (
                <Text variant="small" soft numberOfLines={1}>
                  {game.opening ?? ""}
                </Text>
              )}
            </View>
            {!wide && <MoveStrip frames={frames} review={review} ply={ply} onPick={setPly} />}
          </>
        }
        board={
          <BoardSpace>
            {(size) =>
              frame ? (
                <Board
                  size={size}
                  pieces={frame.pieces}
                  orientation={player}
                  lastMove={frame.move ? [frame.move.from, frame.move.to] : null}
                  check={frame.check}
                  arrow={arrow}
                  mark={
                    frame.move && reviewed
                      ? { square: frame.move.to, rating: reviewed.rating }
                      : null
                  }
                  onSquarePress={() => setPly(Math.min(last, ply + 1))}
                />
              ) : null
            }
          </BoardSpace>
        }
      >
        {wide && (
          <MoveTable
            moves={frames.slice(1).map((frame) => frame.move?.san ?? "")}
            current={ply}
            review={review}
            onPick={setPly}
          />
        )}
        <Text variant="smallStrong" soft style={{ textAlign: "center" }}>
          {ply === 0
            ? "Start"
            : `Move ${Math.ceil(ply / 2)}${ply % 2 ? "" : "…"} ${frame?.move?.san ?? ""}`}
          {review ? ` · ${evalText(review.evals[ply] ?? 0)}` : ""}
        </Text>
        {iris ? <IrisSays {...iris} fixed size={44} /> : <ReviewPrompt id={id} pgn={game.pgn} />}
        <BottomBar
          items={[
            { icon: "menu", label: "Options", onPress: () => setMenu(true) },
            { icon: "chart", label: "Report", disabled: !review, onPress: () => setReport(true) },
            {
              icon: "down",
              label: "Mistake",
              primary: true,
              disabled: nextMistake === undefined,
              onPress: () => nextMistake !== undefined && setPly(nextMistake),
            },
            { icon: "back", label: "Back", disabled: ply === 0, onPress: () => setPly(ply - 1) },
            {
              icon: "forward",
              label: "Forward",
              disabled: ply === last,
              onPress: () => setPly(ply + 1),
            },
          ]}
        />
      </BoardLayout>
      <Sheet open={menu} onClose={() => setMenu(false)}>
        <Text variant="heading">Options</Text>
        <Button
          kind="secondary"
          icon="stepBack"
          title="Go to the start"
          onPress={() => {
            setPly(0)
            setMenu(false)
          }}
        />
        <Button
          kind="secondary"
          icon="stepForward"
          title="Go to the end"
          onPress={() => {
            setPly(last)
            setMenu(false)
          }}
        />
        <Button
          kind="danger"
          icon="trash"
          title="Delete this game"
          onPress={() => {
            setMenu(false)
            remove()
          }}
        />
      </Sheet>

      <Sheet open={report && !!review} onClose={() => setReport(false)}>
        {review ? (
          <Report
            review={review}
            player={game.player}
            names={{
              w: game.player === "w" ? "You" : game.white,
              b: game.player === "b" ? "You" : game.black,
            }}
            ply={ply}
            onPick={setPly}
          />
        ) : null}
      </Sheet>
    </Screen>
  )
}

const RATINGS: MoveRating[] = ["best", "good", "pointless", "mistake", "blunder"]

/** How the game went: White's chances over time, then each side's accuracy and move ratings. */
function Report({
  review,
  player,
  names,
  ply,
  onPick,
}: {
  review: GameReview
  player: Color | null
  names: Record<Color, string>
  ply: number
  onPick: (ply: number) => void
}) {
  const { width: screen } = useWindowDimensions()
  const width = screen - 40
  const height = 80
  const { evals } = review
  const x = (i: number) => (evals.length > 1 ? (i / (evals.length - 1)) * width : 0)
  const y = (cp: number) => ((100 - winPercent(cp)) / 100) * height
  const area = `0,${height} ${evals.map((cp, i) => `${x(i).toFixed(1)},${y(cp).toFixed(1)}`).join(" ")} ${width},${height}`
  const sides: Color[] = player === "b" ? ["b", "w"] : ["w", "b"]

  return (
    <>
      <View
        style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" }}
      >
        <Text variant="heading">How it went</Text>
        <Text variant="small" soft>
          {evalText(evals[ply] ?? 0)}
        </Text>
      </View>
      <Pressable
        accessibilityLabel="White’s winning chances over the game. Tap to jump to a move."
        onPress={(event) =>
          onPick(Math.round((event.nativeEvent.locationX / width) * (evals.length - 1)))
        }
      >
        <Svg
          width={width}
          height={height}
          style={{ borderRadius: 8, backgroundColor: colors.sunk }}
        >
          <Polygon points={area} fill="#c9d0db" />
          <Line
            x1={0}
            y1={height / 2}
            x2={width}
            y2={height / 2}
            stroke="#6b7b98"
            strokeDasharray="4 4"
          />
          {review.moves.map((move, i) =>
            (move.rating === "mistake" || move.rating === "blunder") &&
            (!player || move.color === player) ? (
              <Circle
                // biome-ignore lint/suspicious/noArrayIndexKey: a move's place is its identity
                key={i}
                cx={x(i + 1)}
                cy={y(evals[i + 1] ?? 0)}
                r={4}
                fill={RATING_COLORS[move.rating]}
              />
            ) : null,
          )}
          <Line x1={x(ply)} y1={0} x2={x(ply)} y2={height} stroke={colors.brass} strokeWidth={2} />
        </Svg>
      </Pressable>
      <View style={{ gap: 6 }}>
        <View style={{ flexDirection: "row" }}>
          <View style={{ flex: 1 }} />
          {sides.map((side) => (
            <Text
              key={side}
              variant="smallStrong"
              numberOfLines={1}
              style={{ width: 96, textAlign: "right" }}
            >
              {names[side]}
            </Text>
          ))}
        </View>
        <ReportRow
          label="Accuracy"
          values={sides.map((side) => `${Math.round(review.accuracy[side])}%`)}
        />
        {RATINGS.map((rating) => (
          <ReportRow
            key={rating}
            label={RATING_TEXT[rating]}
            color={RATING_COLORS[rating]}
            values={sides.map((side) =>
              String(
                review.moves.filter((move) => move.color === side && move.rating === rating).length,
              ),
            )}
          />
        ))}
      </View>
    </>
  )
}

function ReportRow({ label, values, color }: { label: string; values: string[]; color?: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center" }}>
      <Text variant="small" color={color} style={{ flex: 1 }}>
        {label}
      </Text>
      {values.map((value, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: one column per side
        <Text key={i} variant="smallStrong" style={{ width: 96, textAlign: "right" }}>
          {value}
        </Text>
      ))}
    </View>
  )
}

/** The moves in one scrolling row, coloured by rating, kept on the current one. */
function MoveStrip({
  frames,
  review,
  ply,
  onPick,
}: {
  frames: Frame[]
  review: GameReview | null
  ply: number
  onPick: (ply: number) => void
}) {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null)
  const offsets = useRef<number[]>([])
  useEffect(() => {
    const x = offsets.current[ply] ?? 0
    scroll.current?.scrollTo({ x: Math.max(0, x - 60), animated: true })
  }, [ply])
  return (
    <ScrollView
      ref={scroll}
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ flexGrow: 0 }}
      contentContainerStyle={{ gap: 6, alignItems: "center", paddingHorizontal: 4 }}
    >
      {frames.slice(1).map((frame, index) => {
        const at = index + 1
        const rating = review?.moves[index]?.rating ?? "good"
        const on = at === ply
        return (
          <Pressable
            // biome-ignore lint/suspicious/noArrayIndexKey: a move's place is its identity
            key={index}
            accessibilityRole="button"
            accessibilityLabel={`${frame.move?.san}, ${RATING_TEXT[rating]}`}
            onPress={() => onPick(at)}
            onLayout={(event) => {
              offsets.current[at] = event.nativeEvent.layout.x
            }}
            style={{
              minHeight: 32,
              paddingHorizontal: 9,
              borderRadius: 8,
              justifyContent: "center",
              backgroundColor: on ? colors.brass : colors.panel,
              borderWidth: 1,
              borderColor: on
                ? colors.brass
                : rating === "good"
                  ? colors.line
                  : RATING_COLORS[rating],
            }}
          >
            <Text variant="smallStrong" color={on ? colors.onBrass : RATING_COLORS[rating]}>
              {index % 2 === 0 ? `${index / 2 + 1}. ` : ""}
              {frame.move?.san}
            </Text>
          </Pressable>
        )
      })}
    </ScrollView>
  )
}

/** Reviews the game with Stockfish on the phone, unless a review arrives from another device. */
function ReviewPrompt({ id, pgn }: { id: string; pgn: string }) {
  const [progress, setProgress] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const stopped = useRef(false)
  useEffect(
    () => () => {
      stopped.current = true
    },
    [],
  )

  async function run() {
    setError(null)
    setProgress(0)
    try {
      const review = await reviewPgn(
        pgn,
        (done, total) => setProgress(done / total),
        () => stopped.current,
      )
      if (review) library.saveReview(id, review)
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : String(failure))
    } finally {
      if (!stopped.current) setProgress(null)
    }
  }

  return (
    <View style={{ gap: 8 }}>
      {error && (
        <Text color={colors.danger} variant="small" numberOfLines={3}>
          {error}
        </Text>
      )}
      {progress !== null ? (
        <View
          style={{ height: 8, borderRadius: 4, backgroundColor: colors.sunk, overflow: "hidden" }}
        >
          <View
            style={{
              width: `${Math.round(progress * 100)}%`,
              height: 8,
              backgroundColor: colors.brass,
            }}
          />
        </View>
      ) : null}
      <Button
        title={
          progress !== null ? `Reviewing… ${Math.round(progress * 100)}%` : "Review with Stockfish"
        }
        loading={progress !== null}
        onPress={() => void run()}
      />
    </View>
  )
}
