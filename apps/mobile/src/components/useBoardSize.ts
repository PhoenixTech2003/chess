import { useWindowDimensions } from "react-native"

/**
 * The board's width: the whole screen, edge to edge (its wrapper cancels the page margins), kept
 * short enough to leave `reserved` points of height for everything else.
 */
export function useBoardSize(reserved = 330) {
  const { width, height } = useWindowDimensions()
  return Math.floor(Math.min(width, height - reserved, 640))
}
