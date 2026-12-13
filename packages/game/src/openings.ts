import { Chess } from "chess.js"
import { applyTrackedMove, trackPieces } from "./pieces"

export function openingPosition(line: string) {
  const chess = new Chess()
  const history = []
  const moves = []
  let pieces = trackPieces(chess)
  for (const san of line ? line.split(" ") : []) {
    if (chess.isGameOver() || !chess.moves().includes(san)) return null
    history.push(pieces)
    const move = chess.move(san)
    moves.push(move)
    pieces = applyTrackedMove(pieces, move)
  }
  return { chess, history, pieces, moves }
}
