import {
  applyTrackedMove,
  type GameReview,
  type MoveRating,
  readPgn,
  type TrackedPiece,
  trackPieces,
} from "@chess/game"
import { Chess, type Color, type Move, type Square } from "chess.js"
import { router, useLocalSearchParams } from "expo-router"
import { useEffect, useMemo, useRef, useState } from "react"
import { Alert, Pressable, ScrollView, View } from "react-native"
import { Board } from "@/components/Board"
import { IrisSays } from "@/components/Iris"
import { Button, Card, IconButton, Screen, Text } from "@/components/ui"
import { useBoardSize } from "@/components/useBoardSize"
import { opponentOf, RESULT_TEXT, resultFor } from "@/data/games"
import { useGame, useReview } from "@/data/hooks"
import { library } from "@/data/library"
import { reviewPgn } from "@/engine/engine"
import { colors } from "@/theme"

type Frame = { pieces: TrackedPiece[]; move: Move | null; check: Square | null }

/** Every position of the game, so stepping through it is instant. */
function framesOf(pgn: string): Frame[] {
  const parsed = readPgn(pgn)
  if (!parsed) return []
  const replay = new Chess()
  let pieces = trackPieces(replay)
  const frames: Frame[] = [{ pieces, move: null, check: null }]
  for (const move of parsed.chess.history({ verbose: true })) {
    replay.move(move.san)
    pieces = applyTrackedMove(pieces, move)
    const king = replay.inCheck()
      ? (pieces.find((piece) => piece.type === "k" && piece.color === replay.turn())?.square ??
        null)
      : null
    frames.push({ pieces, move, check: king })
  }
  return frames
}

const RATING_TEXT: Record<MoveRating, string> = {
  best: "Best move",
  good: "Good move",
  pointless: "Pointless",
  mistake: "Mistake",
  blunder: "Blunder",
}
const RATING_TONE = {
  best: "good",
  good: "good",
  pointless: "muted",
  mistake: "warn",
  blunder: "bad",
} as const
const RATING_COLOR: Record<MoveRating, string> = {
  best: "#5fae84",
  good: colors.inkSoft,
  pointless: "#8792a8",
  mistake: "#d9a441",
  blunder: "#e36a5c",
}

function evalText(cp: number): string {
  if (Math.abs(cp) >= 9000) return cp > 0 ? "White mates" : "Black mates"
  const pawns = (cp / 100).toFixed(1)
  return cp > 0 ? `White +${pawns}` : cp < 0 ? `Black +${(-cp / 100).toFixed(1)}` : "Even"
}

export default function ReviewScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const game = useGame(id)
  const review = useReview(id)
  const pgn = game?.pgn
  const frames = useMemo(() => (pgn ? framesOf(pgn) : []), [pgn])
  const [ply, setPly] = useState(0)
  const size = useBoardSize(400)
  const last = frames.length - 1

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
  const arrow =
    reviewed?.best && reviewed.rating !== "best" && reviewed.rating !== "good"
      ? { from: reviewed.best.slice(0, 2) as Square, to: reviewed.best.slice(2, 4) as Square }
      : null
  const mistakes = (review?.moves ?? [])
    .map((move, index) => ({ move, ply: index + 1 }))
    .filter(
      ({ move }) =>
        move.color === player && (move.rating === "mistake" || move.rating === "blunder"),
    )
  const nextMistake = mistakes.find((item) => item.ply > ply) ?? mistakes[0]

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

  return (
    <Screen edges={["top", "bottom"]} style={{ paddingHorizontal: 12, gap: 10 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
        <IconButton name="back" label="Back" onPress={() => router.back()} plain />
        <View style={{ flex: 1 }}>
          <Text variant="heading" numberOfLines={1}>
            You vs {opponentOf(game)}
          </Text>
          <Text variant="small" soft numberOfLines={1}>
            {RESULT_TEXT[resultFor(game)]} · {game.opening ?? "Unknown opening"}
          </Text>
        </View>
        <IconButton name="trash" label="Delete game" onPress={remove} plain />
      </View>

      <ScrollView
        contentContainerStyle={{ gap: 12, paddingBottom: 16 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ alignItems: "center" }}>
          {frame ? (
            <Board
              size={size}
              pieces={frame.pieces}
              orientation={player}
              lastMove={frame.move ? [frame.move.from, frame.move.to] : null}
              check={frame.check}
              arrow={arrow}
              mark={
                frame.move && reviewed ? { square: frame.move.to, rating: reviewed.rating } : null
              }
              onSquarePress={() => setPly(Math.min(last, ply + 1))}
            />
          ) : null}
        </View>

        <View
          style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 }}
        >
          <IconButton
            name="stepBack"
            label="Start"
            onPress={() => setPly(0)}
            disabled={ply === 0}
          />
          <IconButton
            name="back"
            label="Previous move"
            onPress={() => setPly(ply - 1)}
            disabled={ply === 0}
          />
          <Text variant="smallStrong" style={{ minWidth: 90, textAlign: "center" }}>
            {ply === 0
              ? "Start"
              : `Move ${Math.ceil(ply / 2)}${ply % 2 ? "" : "…"} ${frame?.move?.san ?? ""}`}
          </Text>
          <IconButton
            name="forward"
            label="Next move"
            onPress={() => setPly(ply + 1)}
            disabled={ply === last}
          />
          <IconButton
            name="stepForward"
            label="End"
            onPress={() => setPly(last)}
            disabled={ply === last}
          />
        </View>

        {review ? (
          <>
            <IrisSays {...irisFor(review, ply, player)} />
            <View style={{ flexDirection: "row", gap: 8 }}>
              {nextMistake ? (
                <Button
                  small
                  title={ply === 0 ? "First mistake" : "Next mistake"}
                  style={{ flex: 1 }}
                  onPress={() => setPly(nextMistake.ply)}
                />
              ) : null}
              <Card style={{ flex: 1, padding: 10, gap: 0, alignItems: "center" }}>
                <Text variant="label" soft>
                  {evalText(review.evals[ply] ?? 0)}
                </Text>
              </Card>
            </View>
            <Accuracy review={review} player={player} opponent={opponentOf(game)} />
            <MoveGrid frames={frames} review={review} ply={ply} onPick={setPly} />
          </>
        ) : (
          <ReviewPrompt id={id} pgn={game.pgn} />
        )}
      </ScrollView>
    </Screen>
  )
}

function irisFor(review: GameReview, ply: number, player: Color) {
  const move = review.moves[ply - 1]
  if (!move) {
    return {
      mood: "neutral" as const,
      tag: null,
      line: `You played at *${Math.round(review.accuracy[player])}%* this game. Tap Next mistake and I’ll show you where it went.`,
    }
  }
  const mine = move.color === player
  const tag = { text: RATING_TEXT[move.rating], tone: RATING_TONE[move.rating] }
  if (move.rating === "best" || move.rating === "good") {
    return {
      mood: mine ? ("impressed" as const) : ("neutral" as const),
      tag,
      line: mine ? "That’s the one. Nicely done." : "Fair move from them.",
    }
  }
  if (!mine) return { mood: "smug" as const, tag, line: "They slipped here. Did you catch it?" }
  return {
    mood: move.rating === "blunder" ? ("alarmed" as const) : ("disappointed" as const),
    tag,
    line: "Mmm, the gold arrow was better here.",
  }
}

function Accuracy({
  review,
  player,
  opponent,
}: {
  review: GameReview
  player: Color
  opponent: string
}) {
  const other: Color = player === "w" ? "b" : "w"
  return (
    <View style={{ flexDirection: "row", gap: 10 }}>
      {[
        { name: "You", value: review.accuracy[player] },
        { name: opponent, value: review.accuracy[other] },
      ].map((side) => (
        <Card key={side.name} style={{ flex: 1, padding: 12, gap: 2, alignItems: "center" }}>
          <Text variant="title">{Math.round(side.value)}%</Text>
          <Text variant="label" soft numberOfLines={1}>
            {side.name}
          </Text>
        </Card>
      ))}
    </View>
  )
}

function MoveGrid({
  frames,
  review,
  ply,
  onPick,
}: {
  frames: Frame[]
  review: GameReview
  ply: number
  onPick: (ply: number) => void
}) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
      {frames.slice(1).map((frame, index) => {
        const at = index + 1
        const rating = review.moves[index]?.rating ?? "good"
        const on = at === ply
        return (
          <Pressable
            // biome-ignore lint/suspicious/noArrayIndexKey: a move's place is its identity
            key={index}
            accessibilityRole="button"
            accessibilityLabel={`${frame.move?.san}, ${RATING_TEXT[rating]}`}
            onPress={() => onPick(at)}
            style={{
              minHeight: 34,
              paddingHorizontal: 9,
              borderRadius: 8,
              justifyContent: "center",
              backgroundColor: on ? colors.brass : colors.panel,
              borderWidth: 1,
              borderColor: on
                ? colors.brass
                : rating === "good"
                  ? colors.line
                  : RATING_COLOR[rating],
            }}
          >
            <Text variant="smallStrong" color={on ? colors.onBrass : RATING_COLOR[rating]}>
              {index % 2 === 0 ? `${index / 2 + 1}. ` : ""}
              {frame.move?.san}
            </Text>
          </Pressable>
        )
      })}
    </View>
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
    <Card>
      <Text variant="heading">Not reviewed yet</Text>
      <Text soft>
        {error ??
          "Stockfish looks at every move and finds where the game turned. It takes about a minute on a phone."}
      </Text>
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
    </Card>
  )
}
