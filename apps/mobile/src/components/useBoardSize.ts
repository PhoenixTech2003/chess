import { useWindowDimensions } from "react-native"

/** The board's width: the screen less the page margins, kept short enough to leave room. */
export function useBoardSize(reserved = 330) {
  const { width, height } = useWindowDimensions()
  return Math.floor(Math.min(width - 24, height - reserved, 640))
}
