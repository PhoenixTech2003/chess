import { openingPosition } from "@chess/game"
import type { Color, Move, PieceSymbol, Square } from "chess.js"
import { useMemo, useState } from "react"

export function useOpening(initial: string, onMove?: (move: Move) => void) {
  const [line, setLine] = useState(initial)
  const [droppedId, setDroppedId] = useState<string | null>(null)
  const [selected, select] = useState<Square | null>(null)
  const [promotion, setPromotion] = useState<Move[] | null>(null)
  const position = useMemo(() => openingPosition(line), [line])
  if (!position) throw new Error("Invalid opening")
  const { chess, pieces } = position
  const turn = chess.turn()
  const over = chess.isGameOver()
  const last = position.moves.at(-1)
  function change(next: string, droppedId: string | null = null) {
    setDroppedId(droppedId)
    setLine(next)
    select(null)
    setPromotion(null)
  }
  function play(move: Move, dropped = false) {
    onMove?.(move)
    change(
      line ? `${line} ${move.san}` : move.san,
      dropped ? pieces.find((p) => p.square === move.from)?.id : null,
    )
  }
  function move(from: Square, to: Square, dropped = false) {
    if (over) return false
    const moves = chess.moves({ square: from, verbose: true }).filter((m) => m.to === to)
    const first = moves[0]
    if (!first) return false
    if (first.promotion) setPromotion(moves)
    else play(first, dropped)
    return true
  }
  return {
    line,
    change,
    turn,
    over,
    promotion,
    undo: () => change(line.split(" ").slice(0, -1).join(" ")),
    promote(piece: PieceSymbol | null) {
      const choice = promotion?.find((m) => m.promotion === piece)
      if (choice) play(choice)
      else setPromotion(null)
    },
    board: {
      droppedId,
      pieces,
      selected,
      check: chess.inCheck()
        ? pieces.find((p) => p.type === "k" && p.color === turn)?.square
        : null,
      targets: selected ? chess.moves({ square: selected, verbose: true }).map((m) => m.to) : [],
      lastMove: last ? ([last.from, last.to] as const) : null,
      canDrag: ({ color }: { color: Color }) => !over && color === turn,
      onPieceDrop: (from: Square, to: Square) => move(from, to, true),
      onSquarePress(square: Square) {
        if (over || (selected && move(selected, square))) return
        select(square !== selected && chess.get(square)?.color === turn ? square : null)
      },
    },
  }
}
