import {
  DIFFICULTIES,
  hintLabel,
  kindName,
  PUZZLE_KINDS,
  type PuzzleKind,
  puzzleIris,
  THEME_WORDS,
  themeInfo,
  usePuzzle,
} from "@chess/core"
import { lichessPuzzle, type Puzzle, type PuzzleDifficulty } from "@chess/game"
import { useValue } from "@legendapp/state/react"
import * as Haptics from "expo-haptics"
import { router, useLocalSearchParams } from "expo-router"
import { useCallback, useEffect, useRef, useState } from "react"
import { Linking, ScrollView, View } from "react-native"
import { GestureDetector, usePanGesture } from "react-native-gesture-handler"
import Animated, { SlideInDown, SlideInUp, SlideOutDown, SlideOutUp } from "react-native-reanimated"
import { scheduleOnRN } from "react-native-worklets"
import { Board } from "@/components/Board"
import { IrisSays } from "@/components/Iris"
import { Sheet } from "@/components/Sheet"
import { Button, IconButton, Screen, Text } from "@/components/ui"
import { useBoardSize } from "@/components/useBoardSize"
import { library } from "@/data/library"
import { settings$ } from "@/data/settings"
import { colors } from "@/theme"

/** Where the next puzzle comes from. Lichess puzzles are fetched one at a time, two ahead. */
function puzzleSource(kind: PuzzleKind, difficulty: PuzzleDifficulty) {
  if (kind === "mine") {
    let list: Puzzle[] | null = null
    let at = 0
    return async () => {
      if (!list) {
        const solved = new Set(library.puzzleStats().solvedIds)
        const shuffled = library.ownPuzzles().sort(() => Math.random() - 0.5)
        list = [
          ...shuffled.filter((p) => !solved.has(p.id)),
          ...shuffled.filter((p) => solved.has(p.id)),
        ]
      }
      const next = list[at++ % Math.max(1, list.length)]
      if (!next)
        throw new Error("No mistakes to practise yet. Review a game first, then come back.")
      return next
    }
  }
  let chain: Promise<unknown> = Promise.resolve()
  const queue: Promise<Puzzle>[] = []
  const request = () => {
    const puzzle = chain.then(() =>
      lichessPuzzle(kind, difficulty, { "user-agent": "Chess phone app" }),
    )
    chain = puzzle.catch(() => undefined)
    puzzle.catch(() => undefined)
    return puzzle
  }
  return () => {
    const next = queue.shift() ?? request()
    while (queue.length < 2) queue.push(request())
    return next
  }
}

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
  const size = useBoardSize(360)

  const [nextPuzzle] = useState(() => puzzleSource(kind, difficulty))
  // Every puzzle this run has shown, and which one is on the board, so swiping down goes back.
  const [seen, setSeen] = useState<{ list: Puzzle[]; at: number }>({ list: [], at: -1 })
  const [direction, setDirection] = useState<"next" | "previous">("next")
  const seenRef = useRef(seen)
  seenRef.current = seen
  const puzzle = seen.list[seen.at] ?? null
  const revisiting = seen.at < seen.list.length - 1
  const [error, setError] = useState<string | null>(null)
  const [solved, setSolved] = useState(0)
  const [seed, setSeed] = useState(0)
  const [details, setDetails] = useState(false)
  const loading = useRef(false)
  const autoNext = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  const advance = useCallback(async () => {
    clearTimeout(autoNext.current)
    if (loading.current) return
    setError(null)
    setDirection("next")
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
  }, [nextPuzzle])

  const previous = useCallback(() => {
    clearTimeout(autoNext.current)
    const { list, at } = seenRef.current
    if (at <= 0) return
    setError(null)
    setDirection("previous")
    setSeen({ list, at: at - 1 })
    setSeed((value) => value + 1)
  }, [])

  useEffect(() => {
    void advance()
    return () => clearTimeout(autoNext.current)
  }, [advance])

  const game = usePuzzle(puzzle, {
    onMove: () => haptics && void Haptics.selectionAsync(),
    onWrong: () =>
      haptics && void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error),
    onDone: (clean) => {
      if (!puzzle || revisiting) return
      library.recordAttempt(puzzle, clean)
      if (clean) {
        setSolved((value) => value + 1)
        if (haptics) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
        // A solved puzzle slides away by itself; a missed one waits so the answer can sink in.
        autoNext.current = setTimeout(() => void advance(), 1400)
      }
    },
  })

  // Swiping up on the panel below the board is the next puzzle; down goes back.
  const swipe = usePanGesture({
    activeOffsetY: [-24, 24],
    onDeactivate: (event) => {
      "worklet"
      if (event.translationY < -60) scheduleOnRN(advance)
      else if (event.translationY > 60) scheduleOnRN(previous)
    },
  })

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
  const themes = (puzzle?.themes ?? [])
    .map((theme) => THEME_WORDS[theme])
    .filter(Boolean)
    .slice(0, 3)
    .join(", ")
  const done = game.status === "solved" || game.status === "finished"
  const enter = direction === "next" ? SlideInDown : SlideInUp
  const exit = direction === "next" ? SlideOutUp : SlideOutDown

  return (
    <Screen edges={["top", "bottom"]} style={{ paddingHorizontal: 12, gap: 10 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
        <IconButton name="back" label="Choose other puzzles" onPress={() => router.back()} plain />
        <View style={{ flex: 1 }}>
          <Text variant="heading" numberOfLines={1}>
            {kindName(kind)}
          </Text>
          <Text variant="small" soft>
            {revisiting ? "Seen before, for practice" : `${solved} solved this run`}
          </Text>
        </View>
        <IconButton
          name="up"
          label="Previous puzzle"
          onPress={previous}
          disabled={seen.at <= 0}
          plain
        />
        <IconButton name="down" label="Next puzzle" onPress={() => void advance()} plain />
      </View>

      <View style={{ height: size, alignItems: "center", overflow: "hidden" }}>
        <Animated.View
          key={puzzle?.id ?? "waiting"}
          entering={enter.springify().damping(20)}
          exiting={exit.duration(220)}
        >
          <Board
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
          />
        </Animated.View>
      </View>

      {game.moves.total > 1 ? (
        <View
          style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 }}
        >
          <IconButton
            name="back"
            label="Move back"
            onPress={game.back}
            disabled={game.moves.at === 0}
          />
          <Text variant="smallStrong" style={{ minWidth: 100, textAlign: "center" }}>
            {game.moves.at === 0 ? "Start" : `Move ${game.moves.at} of ${game.moves.total}`}
          </Text>
          <IconButton
            name="forward"
            label="Move forward"
            onPress={game.forward}
            disabled={!game.moves.looking}
          />
          {game.moves.looking ? (
            <Button small kind="ghost" title="Back to the puzzle" onPress={game.toLive} />
          ) : null}
        </View>
      ) : null}

      <GestureDetector gesture={swipe}>
        <ScrollView contentContainerStyle={{ gap: 12, paddingBottom: 12 }}>
          <IrisSays {...iris} />
          {puzzle ? (
            <Text variant="small" soft onPress={() => setDetails(true)}>
              {game.solver === "w" ? "White" : "Black"} to move · Rated {puzzle.rating}
              {themes ? ` · ${themes}` : ""} ·{" "}
              <Text variant="smallStrong" color={colors.brass}>
                More
              </Text>
            </Text>
          ) : null}
          <View style={{ flexDirection: "row", gap: 8 }}>
            {done || error ? (
              <Button
                title="Next puzzle"
                style={{ flex: 1 }}
                icon="down"
                onPress={() => void advance()}
              />
            ) : (
              <>
                <Button
                  title={hintLabel(game.hint)}
                  kind="secondary"
                  icon="bulb"
                  style={{ flex: 1 }}
                  disabled={!game.canPlay || game.hint >= 3}
                  onPress={game.giveHint}
                />
                <Button
                  title="Show me"
                  kind="secondary"
                  icon="eye"
                  style={{ flex: 1 }}
                  disabled={!game.canPlay}
                  onPress={game.showSolution}
                />
              </>
            )}
          </View>
          <Text variant="label" soft style={{ textAlign: "center" }}>
            Swipe up here for the next puzzle, down for the last one.
          </Text>
        </ScrollView>
      </GestureDetector>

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
              onPress={() => void Linking.openURL(`https://lichess.org/training/${puzzle.id}`)}
            />
          ) : null}
        </ScrollView>
      </Sheet>
    </Screen>
  )
}
