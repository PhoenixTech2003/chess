import { materialAdvantage } from "@chess/game"
import { type BoardProps, PlayerCard } from "@chess/ui"
import type { Color } from "chess.js"
import { useMemo } from "react"
import { useSettings } from "../settings"
import { DesktopBoard } from "./DesktopBoard"

type PlayBoardProps = BoardProps & {
  player: Color
  playerDetail: string
  engineDetail: string
  active?: Color
  readClock: (side: Color) => number | null
}

export function PlayBoard({
  player,
  playerDetail,
  engineDetail,
  active,
  readClock,
  ...board
}: PlayBoardProps) {
  const { settings } = useSettings()
  const material = useMemo(() => materialAdvantage(board.pieces), [board.pieces])
  function plate(color: Color) {
    return (
      <PlayerCard
        heraldry={settings.board3D && settings.medievalPieces}
        engine={player !== color}
        detail={player === color ? playerDetail : engineDetail}
        color={color}
        readClock={readClock(color) === null ? null : () => readClock(color) ?? 0}
        active={active === color}
        advantage={material[color]}
      />
    )
  }
  return (
    <main className="play-board">
      {plate(board.orientation === "w" ? "b" : "w")}
      <DesktopBoard
        {...board}
        showCoordinates={settings.showCoordinates}
        showTargets={settings.showLegalMoves}
        lastMove={settings.highlightLastMove ? board.lastMove : null}
      />
      {plate(board.orientation)}
    </main>
  )
}
