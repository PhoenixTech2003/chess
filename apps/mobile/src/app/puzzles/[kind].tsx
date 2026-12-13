import {
  AUTO_NEXT_SECONDS,
  DIFFICULTIES,
  hintLabel,
  kindName,
  PUZZLE_KINDS,
  type PuzzleKind,
  puzzleIris,
  puzzleSource,
  themeInfo,
  useAutoNext,
  usePuzzle,
} from "@chess/core"
import type { Puzzle, PuzzleDifficulty } from "@chess/game"
import { useValue } from "@legendapp/state/react"
import * as Haptics from "expo-haptics"
import { router, useLocalSearchParams } from "expo-router"
import { useCallback, useEffect, useRef, useState } from "react"
import { Linking, Pressable, ScrollView, View } from "react-native"
import { GestureDetector, usePanGesture } from "react-native-gesture-handler"
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated"
import { scheduleOnRN } from "react-native-worklets"
import { Board } from "@/components/Board"
import { BoardLayout, BoardSpace, useBoardLayout } from "@/components/BoardSpace"
import { BottomBar } from "@/components/BottomBar"
import { IrisSays } from "@/components/Iris"
import { Sheet } from "@/components/Sheet"
import { Skeleton } from "@/components/Skeleton"
import { ThemeMenu } from "@/components/ThemeMenu"
import { Button, IconButton, Screen, Text } from "@/components/ui"
import { useBoardSounds } from "@/components/useBoardSounds"
import { library } from "@/data/library"
import { settings$ } from "@/data/settings"
import { colors } from "@/theme"

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)

export default function PuzzleRun() {
  const params = useLocalSearchParams()
  const kindParam = one(params.kind)
  const kind: PuzzleKind =
    kindParam === "mine"
      ? "mine"
      : (PUZZLE_KINDS.find((item) => item.value === kindParam)?.value ?? "mix")
  const difficulty: PuzzleDifficulty =
    DIFFICULTIES.find((item) => item.value === one(params.difficulty))?.value ?? "normal"
  const haptics = useValue(settings$.haptics)
  const showTargets = useValue(settings$.showTargets)
  const autoNextSeconds = useValue(settings$.puzzleAutoNext) ?? AUTO_NEXT_SECONDS

  const in3D = useValue(settings$.boardStyle) !== "flat"

  const [nextPuzzle] = useState(() =>
    puzzleSource(kind, difficulty, { library, userAgent: "Chess phone app" }),
  )
  // Every puzzle this run has shown, and which one is on the board, so swiping down goes back.
  const [seen, setSeen] = useState<{ list: Puzzle[]; at: number }>({ list: [], at: -1 })
  const seenRef = useRef(seen)
  seenRef.current = seen
  const puzzle = seen.list[seen.at] ?? null
  const revisiting = seen.at < seen.list.length - 1
  const [error, setError] = useState<string | null>(null)
  const [solved, setSolved] = useState(0)
  const [seed, setSeed] = useState(0)
  const [details, setDetails] = useState(false)
  const loading = useRef(false)
  const autoNext = useAutoNext(autoNextSeconds)
  const stay = autoNext.cancel

  const advance = useCallback(async () => {
    stay()
    if (loading.current) return
    setError(null)
    const { list, at } = seenRef.current
    if (at < list.length - 1) {
      setSeen({ list, at: at + 1 })
      setSeed((value) => value + 1)
      return
    }
    loading.current = true
    try {
      const next = await nextPuzzle()
      setSeen((current) => ({ list: [...current.list, next], at: current.list.length }))
      setSeed((value) => value + 1)
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : String(failure))
    } finally {
      loading.current = false
    }
  }, [nextPuzzle, stay])

  const previous = useCallback(() => {
    stay()
    const { list, at } = seenRef.current
    if (at <= 0) return
    setError(null)
    setSeen({ list, at: at - 1 })
    setSeed((value) => value + 1)
  }, [stay])

  useEffect(() => {
    void advance()
  }, [advance])

  // Solving moves on by itself; the slide is set up further down, after the board's gestures.
  const slideRef = useRef<(to: "next" | "previous") => void>(() => {})
  const { playMove, playEnd } = useBoardSounds()
  const game = usePuzzle(puzzle, {
    onMove: (move) => {
      playMove(move)
      if (haptics) void Haptics.selectionAsync()
    },
    onWrong: () =>
      haptics && void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error),
    onDone: (clean) => {
      if (!puzzle || revisiting) return
      library.recordAttempt(puzzle, clean)
      if (clean) {
        playEnd("win")
        setSolved((value) => value + 1)
        if (haptics) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
        // A solved puzzle slides away by itself after a few seconds to look at it, unless the
        // person stays; a missed one waits so the answer can sink in.
        autoNext.start(() => slideRef.current("next"))
      }
    },
  })

  // Like a feed: the puzzle follows a vertical swipe, then slides away for the next or previous
  // one, or settles back. Buttons and solving slide the same way.
  const { height: screenHeight, width: screenWidth, wide } = useBoardLayout()
  const offset = useSharedValue(0)
  const dragging = useSharedValue(-1)
  // Whether this touch picked up a piece: the board lets go of `dragging` before the swipe ends,
  // so without this a piece dragged up the board would also read as a swipe to the next puzzle.
  const pieceTouch = useSharedValue(false)
  const canGoBack = useSharedValue(false)
  useEffect(() => {
    canGoBack.value = seen.at > 0
  }, [seen.at, canGoBack])
  const cameFrom = useRef<"next" | "previous">("next")

  const change = useCallback(
    (to: "next" | "previous") => {
      cameFrom.current = to
      if (to === "next") void advance()
      else previous()
    },
    [advance, previous],
  )
  const slide = useCallback(
    (to: "next" | "previous") => {
      stay()
      if (loading.current || (to === "previous" && seenRef.current.at <= 0)) {
        offset.value = withTiming(0, { duration: 220, easing: Easing.out(Easing.cubic) })
        return
      }
      offset.value = withTiming(
        to === "next" ? -screenHeight : screenHeight,
        { duration: 200, easing: Easing.in(Easing.cubic) },
        (finished) => {
          if (finished) scheduleOnRN(change, to)
        },
      )
    },
    [offset, screenHeight, change, stay],
  )
  // Whatever comes next (a puzzle, or an error) slides in from the side the last one left by.
  useEffect(() => {
    if (seed === 0 && !error) return
    offset.value = cameFrom.current === "next" ? screenHeight : -screenHeight
    offset.value = withTiming(0, { duration: 260, easing: Easing.out(Easing.cubic) })
  }, [seed, error, offset, screenHeight])

  const swipe = usePanGesture({
    enabled: !in3D,
    activeOffsetY: [-12, 12],
    failOffsetX: [-24, 24],
    onBegin: () => {
      "worklet"
      pieceTouch.value = false
    },
    onUpdate: (event) => {
      "worklet"
      if (dragging.value >= 0) pieceTouch.value = true
      if (pieceTouch.value) return
      const down = event.translationY > 0
      // Nothing before the first puzzle: the pull gives a little, then resists.
      offset.value = down && !canGoBack.value ? event.translationY / 4 : event.translationY
    },
    onDeactivate: (event) => {
      "worklet"
      if (dragging.value >= 0 || pieceTouch.value) return
      const pull = event.translationY + event.velocityY * 0.15
      if (pull < -120) scheduleOnRN(slide, "next")
      else if (pull > 120 && canGoBack.value) scheduleOnRN(slide, "previous")
      else offset.value = withTiming(0, { duration: 220, easing: Easing.out(Easing.cubic) })
    },
  })
  slideRef.current = slide
  const moving = useAnimatedStyle(() => ({ transform: [{ translateY: offset.value }] }))

  const iris = error
    ? { mood: "disappointed" as const, tag: null, line: error }
    : puzzle
      ? puzzleIris(
          game.status,
          puzzle.source === "mine" ? "mine" : "lichess",
          game.hint,
          seed,
          game.explanation,
        )
      : { mood: "thinking" as const, tag: null, line: "Finding you a good one…" }
  const done = game.status === "solved" || game.status === "finished"

  const status = (
    <View style={{ height: 24, justifyContent: "center", paddingHorizontal: 4 }}>
      {autoNext.pending ? (
        <Countdown ms={autoNext.ms} onStay={stay} />
      ) : puzzle ? (
        game.moves.looking ? (
          <Text variant="small" numberOfLines={1}>
            Move {game.moves.at} of {game.moves.total}. Tap board to return.
          </Text>
        ) : (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 9 }}>
            <View
              style={{
                width: 15,
                height: 15,
                borderRadius: 8,
                backgroundColor: game.solver === "w" ? colors.ink : colors.sunk,
                borderColor: colors.inkFaint,
                borderWidth: 1,
              }}
            />
            <Text variant="bodyStrong" style={{ flex: 1 }}>
              {done ? "Complete" : game.solver === "w" ? "White to move" : "Black to move"}
            </Text>
            <Text variant="small" soft>
              Rated {puzzle.rating}
            </Text>
          </View>
        )
      ) : error ? null : (
        <Skeleton width="70%" height={14} />
      )}
    </View>
  )
  return (
    <Screen
      edges={["top", "bottom", "left", "right"]}
      style={{
        paddingHorizontal: 12,
        paddingBottom: wide ? 8 : 0,
        paddingTop: wide ? 8 : 4,
        gap: 0,
      }}
    >
      <BoardLayout
        gap={0}
        before={
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            <IconButton
              name="back"
              label="Choose other puzzles"
              onPress={() => router.back()}
              plain
            />
            <View style={{ flex: 1 }}>
              <Text variant="heading" numberOfLines={1}>
                {kind === "mix" ? "Mixed" : kindName(kind)}
              </Text>
              <Text variant="small" soft numberOfLines={1}>
                {revisiting ? "Practice" : `${solved} solved`}
              </Text>
            </View>
            <ThemeMenu compact />
            <IconButton
              name="up"
              label="Previous puzzle"
              onPress={() => slide("previous")}
              disabled={seen.at <= 0}
              plain
            />
            <IconButton name="down" label="Next puzzle" onPress={() => slide("next")} plain />
          </View>
        }
        board={
          <GestureDetector gesture={swipe}>
            <View style={{ flex: 1, overflow: "hidden", justifyContent: "center" }}>
              <Animated.View
                style={[
                  {
                    flex: 1,
                    maxHeight: screenWidth + 226,
                    justifyContent: "center",
                    gap: screenHeight < 700 ? 6 : 14,
                    paddingVertical: wide ? 0 : 10,
                  },
                  moving,
                ]}
              >
                {!wide && status}
                {/* Touching the board means looking: the solved puzzle stays. */}
                <View onTouchStart={stay} style={{ flex: 1 }}>
                  <BoardSpace>
                    {(size) =>
                      error ? (
                        <View style={{ gap: 12, alignItems: "center" }}>
                          <Text variant="heading">Couldn’t load this puzzle</Text>
                          <Button title="Try again" onPress={() => void advance()} />
                        </View>
                      ) : !puzzle ? (
                        <View accessible accessibilityLabel="Finding a puzzle">
                          <Skeleton width={size} height={size} radius={0} />
                        </View>
                      ) : (
                        <Board
                          key={in3D ? "3d" : (puzzle?.id ?? "waiting")}
                          size={size}
                          pieces={game.pieces}
                          orientation={game.solver}
                          selected={game.selected}
                          targets={showTargets ? game.targets : []}
                          lastMove={game.lastMove}
                          check={game.check}
                          droppedId={game.droppedId}
                          arrow={game.arrow}
                          canDrag={(piece) => game.canPlay && piece.color === game.solver}
                          onSquarePress={game.pressSquare}
                          onPieceDrop={game.dropPiece}
                          alongside={swipe}
                          dragging={dragging}
                        />
                      )
                    }
                  </BoardSpace>
                </View>
                {!wide && <IrisSays {...iris} size={44} fixed />}
              </Animated.View>
            </View>
          </GestureDetector>
        }
      >
        {wide && (
          <View style={{ flex: 1, gap: 24, justifyContent: "center" }}>
            {status}
            <IrisSays {...iris} size={52} />
          </View>
        )}
        <BottomBar
          items={[
            { icon: "menu", label: "Options", onPress: () => setDetails(true) },
            {
              icon: "bulb",
              label: hintLabel(game.hint),
              disabled: !game.canPlay || game.hint >= 3,
              onPress: game.giveHint,
            },
            done || error
              ? { icon: "down", label: "Next", primary: true, onPress: () => slide("next") }
              : {
                  icon: "eye",
                  label: "Show me",
                  primary: true,
                  disabled: !game.canPlay,
                  onPress: game.showSolution,
                },
            {
              icon: "back",
              label: "Back",
              disabled: game.moves.total === 0 || game.moves.at === 0,
              onPress: () => {
                stay()
                game.back()
              },
            },
            {
              icon: "forward",
              label: "Forward",
              disabled: !game.moves.looking,
              onPress: () => {
                stay()
                game.forward()
              },
            },
          ]}
        />
      </BoardLayout>
      <Sheet open={details && !!puzzle} onClose={() => setDetails(false)}>
        <Text variant="heading">About this puzzle</Text>
        <ScrollView contentContainerStyle={{ gap: 12 }}>
          <Text soft>
            Rated {puzzle?.rating}. {game.solver === "w" ? "White" : "Black"} to move.
          </Text>
          {(puzzle?.themes ?? []).map((theme) => {
            const info = themeInfo(theme)
            return info ? (
              <View key={theme} style={{ gap: 2 }}>
                <Text variant="bodyStrong">{info.name}</Text>
                <Text variant="small" soft>
                  {info.about}
                </Text>
              </View>
            ) : null
          })}
          {puzzle?.source === "lichess" ? (
            <Button
              kind="secondary"
              title="Open on Lichess"
              onPress={() =>
                void Linking.openURL(
                  `https://lichess.org/training/${puzzle.id.replace(/^lichess:/, "")}`,
                )
              }
            />
          ) : null}
        </ScrollView>
      </Sheet>
    </Screen>
  )
}

/** The few seconds before a solved puzzle moves on, filling up, and the way to stay on it. */
function Countdown({ ms, onStay }: { ms: number; onStay: () => void }) {
  const fill = useSharedValue(0)
  useEffect(() => {
    fill.value = withTiming(1, { duration: ms, easing: Easing.linear })
  }, [fill, ms])
  const bar = useAnimatedStyle(() => ({ transform: [{ scaleX: fill.value }] }))
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{ flexDirection: "row", alignItems: "center", gap: 12, height: 20 }}
    >
      <View
        style={{
          flex: 1,
          height: 6,
          borderRadius: 3,
          overflow: "hidden",
          backgroundColor: colors.lineStrong,
        }}
      >
        <Animated.View
          style={[
            { height: 6, borderRadius: 3, backgroundColor: colors.brass, transformOrigin: "left" },
            bar,
          ]}
        />
      </View>
      <Text variant="small" soft accessibilityLabel="Next puzzle in a moment">
        Next puzzle
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityHint="Keeps this puzzle on the board"
        onPress={onStay}
        hitSlop={14}
      >
        <Text variant="smallStrong" color={colors.brass}>
          Stay
        </Text>
      </Pressable>
    </View>
  )
}
