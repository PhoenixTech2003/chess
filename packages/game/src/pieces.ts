import type { Chess } from "chess.js"
import { type Color, type Move, type PieceSymbol, SQUARES, type Square } from "chess.js"

export type BoardNote = { from: Square; to: Square }

/** A piece with an id that stays the same as it moves, so the board can animate it. */
export type TrackedPiece = { id: string; color: Color; type: PieceSymbol; square: Square }

export function trackPieces(chess: Chess): TrackedPiece[] {
  const pieces: TrackedPiece[] = []
  for (const square of SQUARES) {
    const piece = chess.get(square)
    if (piece) pieces.push({ id: `${piece.color}${piece.type}-${square}`, ...piece, square })
  }
  return pieces
}

const CASTLING_ROOK: Record<string, [Square, Square]> = {
  g1: ["h1", "f1"],
  c1: ["a1", "d1"],
  g8: ["h8", "f8"],
  c8: ["a8", "d8"],
}

export function applyTrackedMove(pieces: readonly TrackedPiece[], move: Move): TrackedPiece[] {
  let captureSquare: Square | undefined
  if (move.isEnPassant()) captureSquare = `${move.to[0]}${move.from[1]}` as Square
  else if (move.isCapture()) captureSquare = move.to

  const rook =
    move.isKingsideCastle() || move.isQueensideCastle() ? CASTLING_ROOK[move.to] : undefined

  return pieces
    .filter((piece) => piece.square !== captureSquare)
    .map((piece) => {
      if (piece.square === move.from) {
        return { ...piece, square: move.to, type: move.promotion ?? piece.type }
      }
      if (rook && piece.square === rook[0]) return { ...piece, square: rook[1] }
      return piece
    })
}
