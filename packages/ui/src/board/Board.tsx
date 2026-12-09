import { type MoveRating, RATING_MARK, type TrackedPiece } from "@chess/game"
import type { GridCell } from "@ui-sdk/core"
import { createParts } from "@ui-sdk/react/primitive"
import type { Color, PieceSymbol, Square } from "chess.js"
import { AnimatePresence, motion, type PanInfo, useAnimate } from "motion/react"
import { useMemo, useRef } from "react"
import { chessboard } from "./chessboard"

const parts = createParts(chessboard, { root: "div", row: "div", square: "div" })

const FILES = "abcdefgh"
const GLYPHS: Record<PieceSymbol, string> = {
  k: "♚︎",
  q: "♛︎",
  r: "♜︎",
  b: "♝︎",
  n: "♞︎",
  p: "♟︎",
}
const NAMES: Record<PieceSymbol, string> = {
  k: "king",
  q: "queen",
  r: "rook",
  b: "bishop",
  n: "knight",
  p: "pawn",
}

export function squareAt({ row, col }: GridCell, orientation: Color): Square {
  const file = orientation === "w" ? col : 7 - col
  const rank = orientation === "w" ? 8 - row : row + 1
  return `${FILES[file]}${rank}` as Square
}

export function pieceName(piece: Pick<TrackedPiece, "color" | "type">): string {
  return `${piece.color === "w" ? "white" : "black"} ${NAMES[piece.type]}`
}

export type BoardProps = {
  pieces: readonly TrackedPiece[]
  orientation: Color
  label: string
  selected?: Square | null
  targets?: readonly Square[]
  lastMove?: readonly [Square, Square] | null
  check?: Square | null
  showCoordinates?: boolean
  showTargets?: boolean
  /** The piece just dropped by drag: it appears on its square without sliding. */
  droppedId?: string | null
  /** A gold arrow, like the move Stockfish preferred. */
  arrow?: { from: Square; to: Square } | null
  /** A rating mark like "??" in the corner of a square. */
  mark?: { square: Square; rating: MoveRating } | null
  canDrag?: (piece: TrackedPiece) => boolean
  onSquarePress?: (square: Square) => void
  onPieceDrop?: (from: Square, to: Square) => void
  className?: string
}

const ROWS = [0, 1, 2, 3, 4, 5, 6, 7]

export function Board({
  pieces,
  orientation,
  label,
  selected = null,
  targets = [],
  lastMove = null,
  check = null,
  showCoordinates = true,
  showTargets = true,
  droppedId = null,
  arrow = null,
  mark = null,
  canDrag,
  onSquarePress,
  onPieceDrop,
  className,
}: BoardProps) {
  const bySquare = useMemo(() => new Map(pieces.map((piece) => [piece.square, piece])), [pieces])

  function dropAt(from: Square, info: PanInfo) {
    const hit = document
      .elementsFromPoint(info.point.x - window.scrollX, info.point.y - window.scrollY)
      .find((el) => el instanceof HTMLElement && el.dataset.square)
    const to = (hit as HTMLElement | undefined)?.dataset.square as Square | undefined
    // A press that wobbled into a drag but stayed on its square is a click.
    if (to === from) onSquarePress?.(from)
    else if (to) onPieceDrop?.(from, to)
  }

  return (
    <div className="relative">
      <parts.Root
        aria-label={label}
        className={className}
        onSquarePress={(cell) => onSquarePress?.(squareAt(cell, orientation))}
      >
        {ROWS.map((row) => (
          <parts.Row key={row}>
            {ROWS.map((col) => {
              const square = squareAt({ row, col }, orientation)
              const piece = bySquare.get(square)
              const isTarget = showTargets && targets.includes(square)
              const light = (row + col) % 2 === 0
              return (
                <parts.Square
                  key={square}
                  id={`${row}:${col}`}
                  row={row}
                  col={col}
                  data-square={square}
                  data-tone={light ? "light" : "dark"}
                  data-selected={selected === square ? "" : undefined}
                  data-last={lastMove?.includes(square) ? "" : undefined}
                  data-target={isTarget && !piece ? "" : undefined}
                  data-capture={isTarget && piece ? "" : undefined}
                  data-check={check === square ? "" : undefined}
                  aria-label={piece ? `${square}, ${pieceName(piece)}` : square}
                  aria-selected={selected === square}
                >
                  {showCoordinates && col === 0 && (
                    <span aria-hidden="true" data-slot="chessboard-rank">
                      {square[1]}
                    </span>
                  )}
                  {showCoordinates && row === 7 && (
                    <span aria-hidden="true" data-slot="chessboard-file">
                      {square[0]}
                    </span>
                  )}
                </parts.Square>
              )
            })}
          </parts.Row>
        ))}
      </parts.Root>
      <div data-slot="chessboard-pieces">
        <AnimatePresence initial={false}>
          {pieces.map((piece) => (
            <Piece
              key={piece.id}
              piece={piece}
              orientation={orientation}
              instant={droppedId === piece.id}
              draggable={canDrag?.(piece) ?? false}
              onPress={() => onSquarePress?.(piece.square)}
              onDrop={(info) => dropAt(piece.square, info)}
            />
          ))}
        </AnimatePresence>
      </div>
      <BoardDrawings arrow={arrow} mark={mark} orientation={orientation} />
    </div>
  )
}

const SLIDE = { type: "spring", stiffness: 520, damping: 42 } as const

/**
 * A piece, in a layer above the squares: it slides by transform, so moves never re-measure the
 * board and a sliding piece is never drawn under the squares it crosses. Pieces that can't be
 * dragged let presses through to their square.
 */
function Piece({
  piece,
  orientation,
  instant,
  draggable,
  onPress,
  onDrop,
}: {
  piece: TrackedPiece
  orientation: Color
  instant: boolean
  draggable: boolean
  onPress: () => void
  onDrop: (info: PanInfo) => void
}) {
  const [col, row] = cellOf(piece.square, orientation)
  const cell = { x: `${col * 100}%`, y: `${row * 100}%` }
  const dragged = useRef(false)
  const [scope, animate] = useAnimate<HTMLSpanElement>()
  return (
    <motion.span
      ref={scope}
      aria-hidden="true"
      data-slot="chessboard-piece"
      data-color={piece.color}
      data-draggable={draggable ? "" : undefined}
      initial={false}
      animate={{ ...cell, opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.6, transition: { duration: 0.18 } }}
      transition={instant ? { duration: 0 } : SLIDE}
      drag={draggable}
      dragMomentum={false}
      dragElastic={0}
      whileDrag={{ scale: 1.12, zIndex: 20, cursor: "grabbing" }}
      onDragStart={() => {
        dragged.current = true
      }}
      // Back to its square; a legal drop then moves it on. (dragSnapToOrigin would send it to
      // transform 0,0: the top-left square, since pieces are placed by transform.)
      onDragEnd={(_event, info) => {
        void animate(scope.current, cell, SLIDE)
        onDrop(info)
      }}
      onClick={() => {
        if (!dragged.current) onPress()
        dragged.current = false
      }}
    >
      {GLYPHS[piece.type]}
    </motion.span>
  )
}

/** Column and row of a square's top-left corner on screen, in squares. */
function cellOf(square: Square, orientation: Color): [number, number] {
  const file = FILES.indexOf(square[0] ?? "a")
  const rank = Number(square[1])
  return orientation === "w" ? [file, 8 - rank] : [7 - file, rank - 1]
}

const MARK_COLORS: Record<MoveRating, string> = {
  best: "#5fae84",
  good: "#5fae84",
  pointless: "#8792a8",
  mistake: "#d9a441",
  blunder: "#e36a5c",
}

function BoardDrawings({
  arrow,
  mark,
  orientation,
}: {
  arrow: BoardProps["arrow"]
  mark: BoardProps["mark"]
  orientation: Color
}) {
  const label = mark ? RATING_MARK[mark.rating] : null
  return (
    <svg
      viewBox="0 0 8 8"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 size-full overflow-visible"
    >
      <AnimatePresence>
        {arrow && <Arrow key={`${arrow.from}${arrow.to}`} {...arrow} orientation={orientation} />}
        {mark && label && (
          <motion.g
            key={`${mark.square}${mark.rating}`}
            initial={{ opacity: 0, scale: 0.4 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.4 }}
            transition={{ type: "spring", stiffness: 520, damping: 26 }}
            style={{
              transformBox: "fill-box",
              transformOrigin: "center",
            }}
          >
            {(() => {
              const [col, row] = cellOf(mark.square, orientation)
              return (
                <>
                  <circle
                    cx={col + 0.86}
                    cy={row + 0.14}
                    r={0.21}
                    fill={MARK_COLORS[mark.rating]}
                    stroke="#1a2130"
                    strokeWidth={0.05}
                  />
                  <text
                    x={col + 0.86}
                    y={row + 0.145}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize={label.length > 1 ? 0.19 : 0.24}
                    fontWeight={800}
                    fill="#1a2130"
                  >
                    {label}
                  </text>
                </>
              )
            })()}
          </motion.g>
        )}
      </AnimatePresence>
    </svg>
  )
}

function Arrow({ from, to, orientation }: { from: Square; to: Square; orientation: Color }) {
  const [c1, r1] = cellOf(from, orientation)
  const [c2, r2] = cellOf(to, orientation)
  const x1 = c1 + 0.5
  const y1 = r1 + 0.5
  const dx = c2 + 0.5 - x1
  const dy = r2 + 0.5 - y1
  const length = Math.hypot(dx, dy)
  const ux = dx / length
  const uy = dy / length
  // The shaft stops short of the target square's centre, where the head begins.
  const head = 0.34
  const tipX = x1 + ux * (length - 0.12)
  const tipY = y1 + uy * (length - 0.12)
  const baseX = tipX - ux * head
  const baseY = tipY - uy * head
  const side = (k: number) => `${baseX - uy * k},${baseY + ux * k}`
  return (
    <motion.g
      initial={{ opacity: 0 }}
      animate={{ opacity: 0.88 }}
      exit={{ opacity: 0, transition: { duration: 0.15 } }}
      fill="#d4a84b"
      stroke="#d4a84b"
    >
      <motion.path
        d={`M${x1} ${y1} L${baseX} ${baseY}`}
        strokeWidth={0.17}
        strokeLinecap="round"
        fill="none"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.35, ease: "easeOut" }}
      />
      <motion.polygon
        points={`${tipX},${tipY} ${side(0.24)} ${side(-0.24)}`}
        strokeWidth={0}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.25, duration: 0.15 }}
      />
    </motion.g>
  )
}
