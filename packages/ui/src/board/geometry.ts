import type { GridCell } from "@ui-sdk/core"
import type { Color, Square } from "chess.js"
export const FILES = "abcdefgh"
export function squareAt({ row, col }: GridCell, orientation: Color): Square {
  const file = orientation === "w" ? col : 7 - col
  const rank = orientation === "w" ? 8 - row : row + 1
  return `${FILES[file]}${rank}` as Square
}
