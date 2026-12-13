import { type GameSetup, type Side, useChessGame, useCoach } from "@chess/core"
import {
  type Advantage,
  CAPTURED_GLYPHS,
  clampElo,
  describeCaptured,
  formatClock,
  framesOf,
  gameFromPgn,
  groupCaptured,
  materialAdvantage,
  type Outcome,
  openingName,
  openingPosition,
  outcomeTitle,
  TIME_CONTROLS,
} from "@chess/game"
import { useValue } from "@legendapp/state/react"
import type { Color } from "chess.js"
import { randomUUID } from "expo-crypto"
import * as Haptics from "expo-haptics"
import { router, useLocalSearchParams } from "expo-router"
import { type ComponentRef, useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Alert, Pressable, ScrollView, View } from "react-native"
import { SvgXml } from "react-native-svg"
import { Board } from "@/components/Board"
import { BoardLayout, BoardSpace, useBoardLayout } from "@/components/BoardSpace"
import { BottomBar } from "@/components/BottomBar"
import { Icon } from "@/components/Icon"
import { Iris, IrisMessage, IrisSays, IrisTimeline } from "@/components/Iris"
import { timeName } from "@/components/MatchOptions"
import { MoveTable } from "@/components/MoveTable"
import { PromotionSheet } from "@/components/PromotionSheet"
import { PIECE_SVGS } from "@/components/pieces"
import { Sheet } from "@/components/Sheet"
import { Stockfish } from "@/components/Stockfish"
import { ThemeMenu } from "@/components/ThemeMenu"
import { Button, IconButton, Screen, Text } from "@/components/ui"
import { useBoardSounds } from "@/components/useBoardSounds"
import { phoneCoach } from "@/data/coach"
import { library } from "@/data/library"
import { settings$ } from "@/data/settings"
import { playEngine } from "@/engine/engine"
import { colors, fonts } from "@/theme"

function validOpening(line?: string) {
  if (!line) return
  const position = openingPosition(line)
  if (position && !position.chess.isGameOver()) return line
}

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
    opening: validOpening(one("opening")),
  }
}

export default function GameScreen() {
  const params = useLocalSearchParams()
  const [setup] = useState(() => readSetup(params))
  const pace = useValue(settings$.pace)
  const haptics = useValue(settings$.haptics)
  const showTargets = useValue(settings$.showTargets)
  const coachOn = useValue(settings$.coach) !== false
  const game = useChessGame(setup, pace, playEngine)
  const coach = useCoach({
    enabled: coachOn,
    api: phoneCoach,
    voice: null,
    moves: game.moves,
    player: game.player,
    over: !!game.outcome,
  })
  const [flipped, setFlipped] = useState(false)
  const { wide, height } = useBoardLayout()
  const compact = height < 740
  const short = !wide && height < 680
  const savedId = useSaveWhenOver(game.outcome, game.moves.length, game.pgn, game.player)
  const orientation: Color = flipped ? (game.player === "w" ? "b" : "w") : game.player

  const moveCount = game.moves.length
  const previousCount = useRef(moveCount)
  const { playMove, playEnd } = useBoardSounds()
  useEffect(() => {
    const move = game.moves.at(-1)
    if (move && moveCount > previousCount.current) {
      playMove(move)
      if (haptics) void Haptics.selectionAsync()
    }
    previousCount.current = moveCount
  }, [moveCount, game.moves, haptics, playMove])

  const engineSide: Color = game.player === "w" ? "b" : "w"
  const side = game.player === "w" ? "White" : "Black"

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

  // Back and Forward look over earlier positions; null is the live game.
  const [viewing, setViewing] = useState<number | null>(null)
  const [menu, setMenu] = useState(false)
  const [resultOpen, setResultOpen] = useState(false)
  const [timeline, setTimeline] = useState(false)
  // The line the player closed, or that ran its time; the next one shows again.
  const [dismissed, setDismissed] = useState(0)
  const coachId = coach.id
  const dismiss = useCallback(() => setDismissed(coachId), [coachId])
  const looking = viewing !== null
  const shownPgn = looking ? game.pgn() : ""
  const frames = useMemo(() => (shownPgn ? framesOf(shownPgn) : []), [shownPgn])
  const frame = viewing === null ? null : frames[viewing]
  const shownPieces = frame?.pieces ?? game.pieces
  const material = useMemo(() => materialAdvantage(shownPieces), [shownPieces])
  const outcome = game.outcome
  useEffect(() => {
    if (outcome) {
      setResultOpen(true)
      playEnd(outcome.winner === null ? "draw" : outcome.winner === game.player ? "win" : "loss")
    }
  }, [outcome, game.player, playEnd])

  function step(by: number) {
    const next = (viewing ?? moveCount) + by
    setViewing(next >= moveCount ? null : Math.max(0, next))
  }

  const sans = game.moves.map((move) => move.san)
  const title =
    openingName(sans.slice(0, viewing ?? moveCount)) ??
    (setup.time === "Untimed" ? "Untimed game" : timeName(setup.time))
  const showComment = !frame && !outcome && dismissed !== coach.id && (coach.line || coach.pending)
  const moveStrip = (
    <View
      style={{
        height: 40,
        flex: short && coachOn ? 1 : undefined,
        backgroundColor: colors.sunk,
        borderRadius: 10,
        overflow: "hidden",
      }}
    >
      <MoveStrip moves={sans} current={viewing === null ? moveCount : viewing} onPick={pickMove} />
    </View>
  )
  function takeBack() {
    setViewing(null)
    game.takeBack()
  }
  function pickMove(ply: number) {
    setViewing(ply >= moveCount ? null : ply)
  }
  const opponent = (
    <PlayerRow
      name="Stockfish"
      engine
      color={engineSide}
      detail={
        game.engineError ??
        (!game.ready ? "Waking up…" : game.thinking ? "Thinking…" : game.strength)
      }
      readClock={game.control ? () => game.clockFor(engineSide) ?? 0 : null}
      advantage={material[engineSide]}
      active={game.turn === engineSide && !outcome}
    />
  )
  const you = (
    <PlayerRow
      name="You"
      engine={false}
      color={game.player}
      detail={
        frame
          ? "Tap board to return"
          : game.turn === game.player && game.ready && !outcome
            ? `${side}, your move`
            : side
      }
      readClock={game.control ? () => game.clockFor(game.player) ?? 0 : null}
      advantage={material[game.player]}
      active={game.turn === game.player && !outcome}
    />
  )
  return (
    <Screen
      edges={["top", "bottom", "left", "right"]}
      style={{
        paddingHorizontal: 12,
        paddingTop: compact ? 0 : 4,
        paddingVertical: wide ? 8 : 0,
        gap: 0,
      }}
    >
      <BoardLayout
        gap={compact ? 4 : 8}
        before={
          <>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
              <IconButton name="back" label="Leave the game" onPress={leave} plain />
              <Text variant="bodyStrong" numberOfLines={1} style={{ flex: 1 }}>
                {title}
              </Text>
              <ThemeMenu />
            </View>
            {flipped ? you : opponent}
          </>
        }
        board={
          <BoardSpace>
            {(size) => (
              <Board
                size={size}
                pieces={shownPieces}
                orientation={orientation}
                selected={frame ? null : game.selected}
                targets={showTargets && !frame ? game.targets : []}
                lastMove={
                  frame ? (frame.move ? [frame.move.from, frame.move.to] : null) : game.lastMove
                }
                check={frame ? frame.check : game.check}
                droppedId={frame ? null : game.droppedId}
                arrow={frame ? null : coach.arrow}
                mark={frame ? null : coach.mark}
                canDrag={(piece) => !frame && game.canPlay && piece.color === game.player}
                onSquarePress={frame ? () => setViewing(null) : game.pressSquare}
                onPieceDrop={game.dropPiece}
              />
            )}
          </BoardSpace>
        }
      >
        {wide && <MoveTable moves={sans} current={viewing ?? moveCount} onPick={pickMove} />}
        {flipped ? opponent : you}
        {!wide && (!short || !coachOn) && moveStrip}
        {coachOn && (
          <View
            style={{
              height: compact ? 66 : 88,
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
              paddingHorizontal: 6,
            }}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Iris’s commentary"
              onPress={() => setTimeline(true)}
            >
              <Iris mood={coach.mood} size={48} />
            </Pressable>
            {showComment ? (
              <IrisMessage
                key={coach.id}
                line={coach.pending ? "Thinking…" : (coach.line ?? "")}
                tag={coach.tag}
                done={!coach.pending && !coach.streaming}
                onDismiss={dismiss}
                onRead={() => setTimeline(true)}
              />
            ) : short ? (
              moveStrip
            ) : (
              <Pressable
                style={{
                  flex: 1,
                  flexDirection: "row",
                  gap: 10,
                  alignItems: "center",
                  minHeight: 48,
                }}
                onPress={() => setTimeline(true)}
                accessibilityRole="button"
              >
                <View style={{ flex: 1 }}>
                  <Text variant="smallStrong">Coach Iris</Text>
                  <Text variant="small" soft>
                    {coach.history.length ? "View commentary" : "Feedback as you play"}
                  </Text>
                </View>
                <Icon name="forward" color={colors.inkFaint} size={18} />
              </Pressable>
            )}
          </View>
        )}
        <BottomBar
          items={[
            { icon: "menu", label: "Options", onPress: () => setMenu(true) },
            outcome
              ? { icon: "eye", label: "Result", primary: true, onPress: () => setResultOpen(true) }
              : {
                  icon: "undo",
                  label: "Take back",
                  disabled: !game.canTakeBack,
                  onPress: takeBack,
                },
            {
              icon: "back",
              label: "Back",
              disabled: viewing === 0 || moveCount === 0,
              onPress: () => step(-1),
            },
            { icon: "forward", label: "Forward", disabled: !looking, onPress: () => step(1) },
          ]}
        />
      </BoardLayout>
      <Sheet open={menu} onClose={() => setMenu(false)}>
        <Text variant="heading">Options</Text>
        <Button
          kind="secondary"
          icon="flip"
          title="Flip the board"
          onPress={() => {
            setFlipped(!flipped)
            setMenu(false)
          }}
        />
        {!outcome && (
          <Button
            kind="danger"
            icon="flag"
            title="Resign"
            onPress={() => {
              setMenu(false)
              resign()
            }}
          />
        )}
        <Button
          kind="ghost"
          icon="back"
          title="Leave the game"
          onPress={() => {
            setMenu(false)
            leave()
          }}
        />
      </Sheet>
      <Sheet open={timeline} onClose={() => setTimeline(false)}>
        <Text variant="heading">Iris’s commentary</Text>
        <IrisTimeline
          history={coach.history}
          current={viewing ?? moveCount}
          onPick={(ply) => {
            setViewing(ply >= moveCount ? null : ply)
            setTimeline(false)
          }}
        />
      </Sheet>
      <Sheet open={resultOpen && !!outcome} onClose={() => setResultOpen(false)}>
        {outcome ? (
          <ResultCard
            outcome={outcome}
            player={game.player}
            savedId={savedId}
            again={() =>
              router.replace({
                pathname: "/game",
                params: { ...params, game: String(Date.now()) },
              })
            }
          />
        ) : null}
      </Sheet>
      <PromotionSheet open={!!game.promotion} color={game.player} onChoose={game.promote} />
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
  engine,
  color,
  detail,
  readClock,
  active,
  advantage,
}: {
  name: string
  engine: boolean
  color: Color
  detail: string
  /** Null when untimed. The clock redraws itself, so the board doesn't re-render as it ticks. */
  readClock: (() => number) | null
  active: boolean
  /** The points this side is ahead, beside the name, and the pieces it has captured. */
  advantage: Advantage
}) {
  const captured = groupCaptured(advantage.captured)
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 4 }}>
      {engine ? (
        <Stockfish size={40} />
      ) : (
        <View
          style={{
            width: 38,
            height: 38,
            borderRadius: 10,
            backgroundColor: color === "w" ? "#f8f6f1" : "#c9d0db",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <SvgXml xml={PIECE_SVGS[`${color}k`] ?? null} width={30} height={30} />
        </View>
      )}
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <View
            style={{
              width: 12,
              height: 12,
              borderRadius: 6,
              borderWidth: 1,
              borderColor: colors.inkMuted,
              backgroundColor: color === "w" ? colors.ink : colors.sunk,
            }}
          />
          <Text variant="bodyStrong" color={active ? colors.brassHi : colors.ink}>
            {name}
          </Text>
          {advantage.points > 0 ? (
            <View
              style={{
                borderRadius: 999,
                backgroundColor: colors.sunk,
                paddingHorizontal: 8,
                paddingVertical: 2,
              }}
            >
              <Text variant="smallStrong" style={{ fontVariant: ["tabular-nums"] }}>
                +{advantage.points}
              </Text>
            </View>
          ) : null}
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Text variant="small" soft numberOfLines={1} style={{ flexShrink: 1 }}>
            {detail}
          </Text>
          {captured.length > 0 ? (
            <View
              accessible
              accessibilityLabel={describeCaptured(captured)}
              style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
            >
              <Text variant="small" soft>
                ·
              </Text>
              {captured.map(([type, n]) => (
                <View key={type} style={{ flexDirection: "row", alignItems: "baseline" }}>
                  <Text style={{ fontFamily: fonts.pieces, fontSize: 16 }} color={colors.inkFaint}>
                    {CAPTURED_GLYPHS[type]}
                  </Text>
                  {n > 1 ? (
                    <Text variant="small" soft style={{ fontVariant: ["tabular-nums"] }}>
                      {n}
                    </Text>
                  ) : null}
                </View>
              ))}
            </View>
          ) : null}
        </View>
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
        backgroundColor: active ? colors.brass : colors.panel,
      }}
    >
      <Text
        style={{ fontFamily: fonts.bold, fontSize: 20, fontVariant: ["tabular-nums"] }}
        color={active ? colors.onBrass : colors.inkSoft}
      >
        {formatClock(Math.max(0, read()))}
      </Text>
    </View>
  )
}

function MoveStrip({
  moves,
  current,
  onPick,
}: {
  moves: string[]
  /** How many moves the board shows. */
  current: number
  onPick: (ply: number) => void
}) {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null)
  return (
    <ScrollView
      ref={scroll}
      horizontal
      showsHorizontalScrollIndicator={false}
      onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}
      style={{ flex: 1 }}
      contentContainerStyle={{ gap: 4, paddingHorizontal: 4, minHeight: 36, alignItems: "center" }}
    >
      {moves.length === 0 ? (
        <Text variant="small" soft>
          First move
        </Text>
      ) : (
        moves.map((san, index) => {
          const on = index + 1 === current
          return (
            <Text
              // biome-ignore lint/suspicious/noArrayIndexKey: a move's place is its identity
              key={index}
              variant="smallStrong"
              onPress={() => onPick(index + 1)}
              color={on ? colors.onBrass : index % 2 ? colors.inkSoft : colors.ink}
              style={{
                paddingHorizontal: 6,
                paddingVertical: 2,
                borderRadius: 6,
                overflow: "hidden",
                backgroundColor: on ? colors.brass : "transparent",
              }}
            >
              {index % 2 === 0 ? `${index / 2 + 1}. ` : ""}
              {san}
            </Text>
          )
        })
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
