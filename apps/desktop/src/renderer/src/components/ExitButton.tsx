import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@ui-sdk/react/alert-dialog"
import { Button } from "@ui-sdk/react/button"
import { Icon, toolButton } from "./AppHeader"
import { secondaryButton } from "./styles"

export function ExitButton({
  action,
  confirm,
  onExit,
}: {
  action: "leave" | "resign"
  confirm: boolean
  onExit: () => void
}) {
  const resign = action === "resign"
  const className = resign ? `${toolButton} text-danger!` : toolButton
  const label = resign ? (
    <>
      <Icon path="M5 21V4M5 4h12l-2 4 2 4H5" />
      Resign
    </>
  ) : (
    <>
      <Icon path="m15 6-6 6 6 6" />
      Leave
    </>
  )
  const warning = resign ? "Resign this game" : "Discard the current game"
  if (!confirm)
    return (
      <Button
        className={className}
        data-agent-confirm={resign ? warning : undefined}
        onClick={onExit}
      >
        {label}
      </Button>
    )
  return (
    <AlertDialog
      onOpenChange={(open, details) => {
        if (!open && details.returnValue === "confirm") onExit()
      }}
    >
      <AlertDialogTrigger className={className}>{label}</AlertDialogTrigger>
      <AlertDialogBackdrop className="popup fixed inset-0 bg-black/60" />
      <AlertDialogContent className="popup fixed top-1/2 left-1/2 m-0 w-[420px] -translate-1/2 rounded-2xl border border-line-strong bg-panel p-6 text-ink shadow-2xl">
        <AlertDialogTitle className="text-xl font-bold">
          {resign ? "Resign this game?" : "Leave this game?"}
        </AlertDialogTitle>
        <AlertDialogDescription className="mt-2 mb-6 text-ink-muted">
          {resign
            ? "Stockfish wins and the game ends. You can’t take this back."
            : "This game will end without being saved."}
        </AlertDialogDescription>
        <div className="flex justify-end gap-2">
          <AlertDialogClose className={secondaryButton}>Keep playing</AlertDialogClose>
          <AlertDialogClose
            data-agent-confirm={warning}
            value="confirm"
            className={`${secondaryButton} border-danger-line! text-danger!`}
          >
            {resign ? "Confirm resignation" : "Discard game"}
          </AlertDialogClose>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  )
}
