import {
  BOARD_HIGHLIGHTS,
  BOARD_THEMES,
  type MoveRating,
  RATING_COLORS,
  RATING_MARK,
  type TrackedPiece,
} from "@chess/game"
import { useValue } from "@legendapp/state/react"
import type { Color, PieceSymbol, Square } from "chess.js"
import { useEffect, useState } from "react"
import { ActivityIndicator, Alert, View } from "react-native"
import {
  GestureDetector,
  type PanGesture,
  useExclusiveGestures,
  usePanGesture,
  useTapGesture,
} from "react-native-gesture-handler"
import Animated, {
  FadeIn,
  FadeOut,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated"
import Svg, { Circle, Line, Polygon, SvgXml } from "react-native-svg"
import { scheduleOnRN } from "react-native-worklets"
import { settings$ } from "@/data/settings"
import { colors, fonts } from "@/theme"
import Board3D from "./Board3D"
import { useBoardLayout } from "./BoardSpace"
import { PIECE_SVGS } from "./pieces"
import { Text } from "./ui"

const FILES = "abcdefgh"
const NAMES: Record<PieceSymbol, string> = {
  k: "king",
  q: "queen",
  r: "rook",
  b: "bishop",
  n: "knight",
  p: "pawn",
}
/** Column and row on screen (0 to 7, from the top left) of a square. */
function cellOf(square: Square, orientation: Color): [number, number] {
  const file = FILES.indexOf(square[0] ?? "a")
  const rank = Number(square[1]) - 1
  return orientation === "w" ? [file, 7 - rank] : [7 - file, rank]
}

function squareAt(col: number, row: number, orientation: Color): Square {
  const file = orientation === "w" ? col : 7 - col
  const rank = orientation === "w" ? 8 - row : row + 1
  return `${FILES[file]}${rank}` as Square
}

/** A square's index on screen, row by row: what the UI thread can work with. */
const indexOf = (square: Square, orientation: Color) => {
  const [col, row] = cellOf(square, orientation)
  return row * 8 + col
}

export type BoardProps = {
  pieces: readonly TrackedPiece[]
  orientation: Color
  size: number
  selected?: Square | null
  targets?: readonly Square[]
  lastMove?: readonly [Square, Square] | null
  check?: Square | null
  droppedId?: string | null
  arrow?: { from: Square; to: Square } | null
  mark?: { square: Square; rating: MoveRating } | null
  canDrag?: (piece: TrackedPiece) => boolean
  onSquarePress?: (square: Square) => void
  onPieceDrop?: (from: Square, to: Square) => void
  /** A gesture around the board that runs alongside piece dragging, like swiping puzzles. */
  alongside?: PanGesture
  /** Set to the dragged piece's square index while one is dragged, else -1. */
  dragging?: SharedValue<number>
}

export function Board(props: BoardProps) {
  const style = useValue(settings$.boardStyle)
  const theme = useValue(settings$.boardTheme)
  if (style === "flat") return <FlatBoard {...props} />
  return <SceneBoard {...props} medieval={style === "medieval"} theme={theme} />
}
function SceneBoard({
  medieval,
  theme,
  ...props
}: BoardProps & { medieval: boolean; theme: keyof typeof BOARD_THEMES }) {
  const { wide } = useBoardLayout()
  const [ready, setReady] = useState(false)
  const { size, pieces, orientation, selected, targets, lastMove, check, droppedId, arrow, mark } =
    props
  const bounds = wide ? ({ width: "100%", height: "100%" } as const) : { width: size, height: size }
  return (
    <View style={{ ...bounds, borderRadius: 12, overflow: "hidden" }}>
      <Board3D
        position={{
          pieces,
          orientation,
          selected,
          targets,
          lastMove,
          check,
          droppedId,
          arrow,
          mark,
        }}
        draggable={pieces.filter((piece) => props.canDrag?.(piece)).map((piece) => piece.square)}
        medieval={medieval}
        onReady={async () => setReady(true)}
        theme={theme}
        onPress={async (square) => props.onSquarePress?.(square)}
        onDrop={async (from, to) => props.onPieceDrop?.(from, to)}
        onUnavailable={async () => {
          settings$.boardStyle.set("flat")
          Alert.alert(
            "3D unavailable",
            "This device couldn’t start WebGL. Your game will continue in 2D.",
          )
        }}
        dom={{
          scrollEnabled: false,
          bounces: false,
          style: { ...bounds, backgroundColor: colors.ground },
        }}
      />
      {!ready && (
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            inset: 0,
            backgroundColor: colors.well,
            alignItems: "center",
            justifyContent: "center",
            gap: 12,
          }}
        >
          <ActivityIndicator color={colors.brassHi} />
          <Text variant="small" soft>
            Setting up the board…
          </Text>
        </View>
      )}
    </View>
  )
}

function FlatBoard({
  pieces,
  orientation,
  size,
  selected = null,
  targets = [],
  lastMove = null,
  check = null,
  droppedId = null,
  arrow = null,
  mark = null,
  canDrag,
  onSquarePress,
  onPieceDrop,
  alongside,
  dragging,
}: BoardProps) {
  const theme = useValue(settings$.boardTheme)
  const board = { ...BOARD_THEMES[theme], ...BOARD_HIGHLIGHTS }
  const cell = size / 8
  const ownDragFrom = useSharedValue(-1)
  const dragFrom = dragging ?? ownDragFrom
  const dragX = useSharedValue(0)
  const dragY = useSharedValue(0)
  const draggable = useSharedValue<boolean[]>([])

  const pieceAt = new Map(pieces.map((piece) => [piece.square, piece]))
  const canDragKey = pieces.map((piece) => (canDrag?.(piece) ? piece.square : "")).join()
  // biome-ignore lint/correctness/useExhaustiveDependencies: canDragKey is what changes
  useEffect(() => {
    const list = Array<boolean>(64).fill(false)
    for (const piece of pieces)
      if (canDrag?.(piece)) list[indexOf(piece.square, orientation)] = true
    draggable.value = list
  }, [canDragKey, orientation])

  const press = (index: number) =>
    onSquarePress?.(squareAt(index % 8, Math.floor(index / 8), orientation))
  const drop = (from: number, to: number) => {
    const a = squareAt(from % 8, Math.floor(from / 8), orientation)
    const b = squareAt(to % 8, Math.floor(to / 8), orientation)
    if (a !== b) onPieceDrop?.(a, b)
  }

  const tap = useTapGesture({
    onDeactivate: (event) => {
      "worklet"
      if (event.canceled) return
      const col = Math.floor(event.x / cell)
      const row = Math.floor(event.y / cell)
      if (col < 0 || col > 7 || row < 0 || row > 7) return
      scheduleOnRN(press, row * 8 + col)
    },
  })
  const pan = usePanGesture({
    minDistance: 6,
    simultaneousWith: alongside,
    onBegin: (event) => {
      "worklet"
      const index = Math.floor(event.y / cell) * 8 + Math.floor(event.x / cell)
      dragFrom.value = draggable.value[index] ? index : -1
      dragX.value = event.x
      dragY.value = event.y
    },
    onUpdate: (event) => {
      "worklet"
      dragX.value = event.x
      dragY.value = event.y
    },
    onFinalize: (event) => {
      "worklet"
      const from = dragFrom.value
      dragFrom.value = -1
      if (from < 0 || event.canceled) return
      const col = Math.floor(event.x / cell)
      const row = Math.floor(event.y / cell)
      if (col < 0 || col > 7 || row < 0 || row > 7) return
      scheduleOnRN(drop, from, row * 8 + col)
    },
  })
  const gesture = useExclusiveGestures(pan, tap)

  const squares = []
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const square = squareAt(col, row, orientation)
      const dark = (row + col) % 2 === 1
      const last = lastMove?.includes(square)
      const isSelected = selected === square
      squares.push(
        <View
          key={square}
          style={{
            position: "absolute",
            left: col * cell,
            top: row * cell,
            width: cell,
            height: cell,
            backgroundColor: isSelected
              ? dark
                ? board.darkSelected
                : board.lightSelected
              : last
                ? dark
                  ? board.darkLast
                  : board.lightLast
                : dark
                  ? board.dark
                  : board.light,
          }}
        >
          {col === 0 ? (
            <Coord
              text={square[1] ?? ""}
              color={dark ? board.coordOnDark : board.coordOnLight}
              style={{ left: 3, top: 1 }}
            />
          ) : null}
          {row === 7 ? (
            <Coord
              text={square[0] ?? ""}
              color={dark ? board.coordOnDark : board.coordOnLight}
              style={{ right: 3, bottom: 0 }}
            />
          ) : null}
        </View>,
      )
    }
  }

  const label = `Board, ${orientation === "w" ? "white" : "black"} at the bottom. ${pieces.length} pieces.`

  return (
    <GestureDetector gesture={gesture}>
      <View
        accessible
        accessibilityLabel={label}
        style={{ width: size, height: size, borderRadius: 10, overflow: "hidden" }}
      >
        {squares}
        <Svg width={size} height={size} style={{ position: "absolute" }} pointerEvents="none">
          {check
            ? (() => {
                const [col, row] = cellOf(check, orientation)
                return (
                  <Circle
                    cx={(col + 0.5) * cell}
                    cy={(row + 0.5) * cell}
                    r={cell * 0.48}
                    fill="rgb(227,106,92)"
                    opacity={0.7}
                  />
                )
              })()
            : null}
          {targets.map((square) => {
            const [col, row] = cellOf(square, orientation)
            const taken = pieceAt.has(square)
            return taken ? (
              <Circle
                key={square}
                cx={(col + 0.5) * cell}
                cy={(row + 0.5) * cell}
                r={cell * 0.44}
                stroke="rgba(20,26,36,0.3)"
                strokeWidth={cell * 0.07}
                fill="none"
              />
            ) : (
              <Circle
                key={square}
                cx={(col + 0.5) * cell}
                cy={(row + 0.5) * cell}
                r={cell * 0.14}
                fill="rgba(20,26,36,0.3)"
              />
            )
          })}
        </Svg>
        {pieces.map((piece) => (
          <Piece
            key={piece.id}
            piece={piece}
            cell={cell}
            index={indexOf(piece.square, orientation)}
            instant={piece.id === droppedId}
            dragFrom={dragFrom}
            dragX={dragX}
            dragY={dragY}
          />
        ))}
        <Svg width={size} height={size} style={{ position: "absolute" }} pointerEvents="none">
          {arrow ? <Arrow {...arrow} cell={cell} orientation={orientation} /> : null}
        </Svg>
        {mark && RATING_MARK[mark.rating]
          ? (() => {
              const [col, row] = cellOf(mark.square, orientation)
              const badge = cell * 0.42
              return (
                <View
                  pointerEvents="none"
                  style={{
                    position: "absolute",
                    left: Math.min((col + 1) * cell - badge * 0.75, size - badge),
                    top: Math.max(row * cell - badge * 0.25, 0),
                    width: badge,
                    height: badge,
                    borderRadius: badge / 2,
                    backgroundColor: RATING_COLORS[mark.rating],
                    borderWidth: 1.5,
                    borderColor: colors.ground,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Text
                    style={{
                      fontFamily: fonts.heavy,
                      fontSize: badge * 0.5,
                      lineHeight: badge * 0.62,
                    }}
                    color={colors.ground}
                  >
                    {RATING_MARK[mark.rating]}
                  </Text>
                </View>
              )
            })()
          : null}
      </View>
    </GestureDetector>
  )
}

function Coord({ text, color, style }: { text: string; color: string; style: object }) {
  return (
    <Text
      style={[
        { position: "absolute", fontFamily: fonts.bold, fontSize: 10, lineHeight: 12 },
        style,
      ]}
      color={color}
    >
      {text}
    </Text>
  )
}

function Piece({
  piece,
  cell,
  index,
  instant,
  dragFrom,
  dragX,
  dragY,
}: {
  piece: TrackedPiece
  cell: number
  index: number
  instant: boolean
  dragFrom: SharedValue<number>
  dragX: SharedValue<number>
  dragY: SharedValue<number>
}) {
  const x = useSharedValue(index % 8)
  const y = useSharedValue(Math.floor(index / 8))
  const at = useSharedValue(index)

  useEffect(() => {
    const left = index % 8
    const top = Math.floor(index / 8)
    at.value = index
    if (instant) {
      x.value = left
      y.value = top
    } else {
      x.value = withTiming(left, { duration: 200 })
      y.value = withTiming(top, { duration: 200 })
    }
  }, [index, instant, at, x, y])

  const style = useAnimatedStyle(() => {
    const dragging = dragFrom.value === at.value
    return {
      zIndex: dragging ? 10 : 1,
      transform: dragging
        ? [
            { translateX: dragX.value - cell / 2 },
            { translateY: dragY.value - cell * 0.9 },
            { scale: 1.25 },
          ]
        : [{ translateX: x.value * cell }, { translateY: y.value * cell }],
    }
  })

  const white = piece.color === "w"
  return (
    <Animated.View
      entering={FadeIn.duration(150)}
      exiting={FadeOut.duration(150)}
      pointerEvents="none"
      accessibilityLabel={`${white ? "white" : "black"} ${NAMES[piece.type]} on ${piece.square}`}
      style={[
        {
          position: "absolute",
          width: cell,
          height: cell,
          alignItems: "center",
          justifyContent: "center",
        },
        style,
      ]}
    >
      <SvgXml xml={PIECE_SVGS[piece.color + piece.type] ?? null} width={cell} height={cell} />
    </Animated.View>
  )
}

function Arrow({
  from,
  to,
  cell,
  orientation,
}: {
  from: Square
  to: Square
  cell: number
  orientation: Color
}) {
  const [c1, r1] = cellOf(from, orientation)
  const [c2, r2] = cellOf(to, orientation)
  const x1 = (c1 + 0.5) * cell
  const y1 = (r1 + 0.5) * cell
  const x2 = (c2 + 0.5) * cell
  const y2 = (r2 + 0.5) * cell
  const angle = Math.atan2(y2 - y1, x2 - x1)
  const head = cell * 0.42
  const endX = x2 - Math.cos(angle) * head * 0.8
  const endY = y2 - Math.sin(angle) * head * 0.8
  const side = (sign: number) =>
    `${x2 - Math.cos(angle) * head + Math.cos(angle + (sign * Math.PI) / 2) * head * 0.55},${
      y2 - Math.sin(angle) * head + Math.sin(angle + (sign * Math.PI) / 2) * head * 0.55
    }`
  return (
    <>
      <Line
        x1={x1}
        y1={y1}
        x2={endX}
        y2={endY}
        stroke={colors.brass}
        strokeWidth={cell * 0.17}
        strokeLinecap="round"
        opacity={0.9}
      />
      <Polygon points={`${x2},${y2} ${side(1)} ${side(-1)}`} fill={colors.brass} opacity={0.9} />
    </>
  )
}
