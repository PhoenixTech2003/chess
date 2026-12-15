import {
  type BoardNote,
  type MoveRating,
  RATING_COLORS,
  RATING_MARK,
  type TrackedPiece,
} from "@chess/game"
import { createParts } from "@ui-sdk/react/primitive"
import type { Color, PieceSymbol, Square } from "chess.js"
import { AnimatePresence, motion, type PanInfo, useMotionValue } from "motion/react"
import { type PointerEvent, useEffect, useMemo, useRef, useState } from "react"
import { ChessPiece } from "./ChessPiece"
import { chessboard } from "./chessboard"

const parts = createParts(chessboard, { root: "div", row: "div", square: "button" })

import { FILES, squareAt } from "./geometry"

export { squareAt } from "./geometry"

const NAMES: Record<PieceSymbol, string> = {
  k: "king",
  q: "queen",
  r: "rook",
  b: "bishop",
  n: "knight",
  p: "pawn",
}

export function pieceName(piece: Pick<TrackedPiece, "color" | "type">): string {
  return `${piece.color === "w" ? "white" : "black"} ${NAMES[piece.type]}`
}

export type BoardProps = {
  /** A 3D scene draws the pieces behind this projected interaction grid. */
  projected?: boolean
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
  notes?: readonly BoardNote[]
  onNotesChange?: (notes: readonly BoardNote[]) => void
  className?: string
}

const ROWS = [0, 1, 2, 3, 4, 5, 6, 7]

export function Board({
  projected = false,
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
  notes: previewNotes,
  onNotesChange,
  className,
}: BoardProps) {
  const bySquare = useMemo(() => new Map(pieces.map((piece) => [piece.square, piece])), [pieces])

  const notes = useBoardNotes(pieces, orientation, previewNotes, onNotesChange)

  function dropAt(from: Square, info: PanInfo) {
    const hit = document
      .elementsFromPoint(info.point.x - window.scrollX, info.point.y - window.scrollY)
      .find((el) => el instanceof HTMLElement && el.dataset.square)
    const to = (hit as HTMLElement | undefined)?.dataset.square as Square | undefined
    if (to && to !== from) onPieceDrop?.(from, to)
  }

  return (
    <div className="relative" {...notes.handlers}>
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
                  type="button"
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
      {!projected && (
        <div data-slot="chessboard-pieces">
          <AnimatePresence initial={false}>
            {pieces.map((piece) => (
              <Piece
                key={piece.id}
                piece={piece}
                orientation={orientation}
                instant={droppedId === piece.id}
                draggable={canDrag?.(piece) ?? false}
                selected={selected === piece.square}
                onPress={() => onSquarePress?.(piece.square)}
                onDrop={(info) => dropAt(piece.square, info)}
              />
            ))}
          </AnimatePresence>
        </div>
      )}
      {notes.drawings}
      {!projected && <BoardDrawings arrow={arrow} mark={mark} orientation={orientation} />}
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
  selected,
  onPress,
  onDrop,
}: {
  piece: TrackedPiece
  orientation: Color
  instant: boolean
  draggable: boolean
  selected: boolean
  onPress: () => void
  onDrop: (info: PanInfo) => void
}) {
  const [col, row] = cellOf(piece.square, orientation)
  const cell = { x: `${col * 100}%`, y: `${row * 100}%` }
  const dragged = useRef(false)
  // Drag in pixels inside the percentage-based slide so Motion never adds the two units.
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const zIndex = useMotionValue(0)
  return (
    <motion.span
      style={{ zIndex }}
      aria-hidden="true"
      data-slot="chessboard-piece"
      data-color={piece.color}
      data-draggable={draggable ? "" : undefined}
      initial={false}
      animate={{ ...cell, opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.6, transition: { duration: 0.18 } }}
      transition={instant ? { duration: 0 } : SLIDE}
    >
      <motion.span
        className="grid size-full place-items-center"
        style={{ x, y }}
        drag={draggable}
        dragMomentum={false}
        whileDrag={{ scale: 1.12, cursor: "grabbing" }}
        onPointerDown={() => {
          dragged.current = false
        }}
        onDragStart={() => {
          zIndex.set(20)
          dragged.current = true
          if (!selected) onPress()
        }}
        onDragEnd={(_event, info) => {
          x.jump(0)
          y.jump(0)
          zIndex.set(0)
          onDrop(info)
        }}
        onClick={() => {
          if (!dragged.current) onPress()
        }}
      >
        <ChessPiece
          type={piece.type}
          color={piece.color}
          className="size-[94%] drop-shadow-[0_2px_1px_#141a2435]"
        />
      </motion.span>
    </motion.span>
  )
}

/** Column and row of a square's top-left corner on screen, in squares. */
function cellOf(square: Square, orientation: Color): [number, number] {
  const file = FILES.indexOf(square[0] ?? "a")
  const rank = Number(square[1])
  return orientation === "w" ? [file, 8 - rank] : [7 - file, rank - 1]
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
                    fill={RATING_COLORS[mark.rating]}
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

function Arrow({
  from,
  to,
  orientation,
  drawn = false,
}: {
  from: Square
  to: Square
  orientation: Color
  drawn?: boolean
}) {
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
  const shaft = `M${x1} ${y1} L${baseX} ${baseY}`
  const headPoints = `${tipX},${tipY} ${side(0.24)} ${side(-0.24)}`
  if (drawn)
    return (
      <g opacity={0.85}>
        <path d={shaft} strokeWidth={0.14} strokeLinecap="round" />
        <polygon points={headPoints} strokeWidth={0} />
      </g>
    )
  return (
    <motion.g
      initial={{ opacity: 0 }}
      animate={{ opacity: 0.88 }}
      exit={{ opacity: 0, transition: { duration: 0.15 } }}
      fill="#d4a84b"
      stroke="#d4a84b"
    >
      <motion.path
        d={shaft}
        strokeWidth={0.17}
        strokeLinecap="round"
        fill="none"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.35, ease: "easeOut" }}
      />
      <motion.polygon
        points={headPoints}
        strokeWidth={0}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.25, duration: 0.15 }}
      />
    </motion.g>
  )
}

const NO_NOTES: readonly BoardNote[] = []

function useBoardNotes(
  pieces: BoardProps["pieces"],
  orientation: Color,
  preview: BoardProps["notes"],
  onChange: BoardProps["onNotesChange"],
) {
  const [position, setPosition] = useState(pieces)
  const [notes, setNotes] = useState(NO_NOTES)
  const [draft, setDraft] = useState<BoardNote | null>(null)
  if (position !== pieces) {
    setPosition(pieces)
    setNotes(NO_NOTES)
    setDraft(null)
  }

  useEffect(() => onChange?.(notes), [notes, onChange])

  function square(event: PointerEvent<HTMLDivElement>) {
    const hit = document
      .elementsFromPoint(event.clientX, event.clientY)
      .find(
        (el) => el instanceof HTMLElement && el.dataset.square && event.currentTarget.contains(el),
      )
    return (hit as HTMLElement | undefined)?.dataset.square as Square | undefined
  }
  const handlers = {
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    onPointerDownCapture(event: PointerEvent<HTMLDivElement>) {
      if (event.button !== 2) {
        if (notes.length) setNotes(NO_NOTES)
        return
      }
      event.stopPropagation()
      event.currentTarget.setPointerCapture(event.pointerId)
      const from = square(event)
      if (from) setDraft({ from, to: from })
    },
    onPointerMove(event: PointerEvent<HTMLDivElement>) {
      if (!draft) return
      const to = square(event)
      if (to && draft.to !== to) setDraft({ ...draft, to })
    },
    onPointerUp(event: PointerEvent<HTMLDivElement>) {
      if (!draft || event.button !== 2) return
      const to = square(event)
      setDraft(null)
      if (!to) return
      const rest = notes.filter((n) => n.from !== draft.from || n.to !== to)
      setNotes(rest.length === notes.length ? [...notes, { from: draft.from, to }] : rest)
    },
    onLostPointerCapture: () => setDraft(null),
  }
  const visible =
    preview ??
    (draft ? [...notes.filter((n) => n.from !== draft.from || n.to !== draft.to), draft] : notes)
  const drawings = visible.length > 0 && (
    <svg
      viewBox="0 0 8 8"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 size-full"
      fill="#007362"
      stroke="#007362"
    >
      {visible.map(({ from, to }) => {
        if (from !== to)
          return <Arrow key={from + to} from={from} to={to} orientation={orientation} drawn />
        const [col, row] = cellOf(from, orientation)
        return (
          <circle
            key={from}
            cx={col + 0.5}
            cy={row + 0.5}
            r={0.44}
            strokeWidth={0.08}
            fill="none"
          />
        )
      })}
    </svg>
  )
  return { handlers, drawings }
}
