import { ChessPiece, pieceName } from "@chess/ui"
import { Button } from "@ui-sdk/react/button"
import {
  Dialog,
  DialogBackdrop,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@ui-sdk/react/dialog"
import type { Color, PieceSymbol } from "chess.js"

const PROMOTIONS: readonly PieceSymbol[] = ["q", "r", "b", "n"]
export function PromotionDialog({
  open,
  color,
  onChoose,
}: {
  open: boolean
  color: Color
  onChoose: (piece: PieceSymbol | null) => void
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onChoose(null)}>
      <DialogBackdrop className="popup fixed inset-0 bg-[rgb(10_14_22/0.6)]" />
      <DialogContent className="popup fixed top-1/2 left-1/2 m-0 -translate-1/2 rounded-2xl border border-line-strong bg-panel p-6 text-ink shadow-2xl">
        <DialogTitle className="m-0 text-xl font-bold">Promote your pawn</DialogTitle>
        <DialogDescription className="mt-1.5 mb-5 text-[15px] text-ink-muted">
          Pick the piece it becomes. Escape cancels the move.
        </DialogDescription>
        <div className="grid grid-cols-4 gap-2">
          {PROMOTIONS.map((piece) => (
            <Button
              key={piece}
              aria-label={pieceName({ color, type: piece })}
              onClick={() => onChoose(piece)}
              className="flex size-20 items-center justify-center rounded-xl bg-well hover:bg-hover"
            >
              <ChessPiece type={piece} color={color} className="size-16" />
            </Button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}
