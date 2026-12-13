import type { ChessGameView } from "@chess/core"
import { Button } from "@ui-sdk/react/button"
import { Input } from "@ui-sdk/react/input"
import { useState } from "react"
import { Icon, toolButton } from "./AppHeader"

export function MoveEntry({ game }: { game: ChessGameView }) {
  const [text, setText] = useState("")
  const [error, setError] = useState(false)
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        if (!game.canPlay || !text.trim()) return
        if (game.playMove(text)) setText("")
        else setError(true)
      }}
    >
      <div className="flex h-12 items-center gap-3 rounded-xl border border-line-strong bg-well pr-1 pl-4 text-ink-faint focus-within:border-brass">
        <Icon path="M2 5h20v14H2zM6 9h.1m4 0h.1m4 0h.1m4 0h.1M6 12h.1m4 0h.1m4 0h.1m4 0h.1M8 15h8" />
        <Input
          aria-label="Enter a move"
          placeholder="Type a move (Nf3 or g1f3)"
          aria-invalid={error}
          value={text}
          onValueChange={(v) => {
            setText(v)
            setError(false)
          }}
          readOnly={!game.canPlay}
          spellCheck={false}
          autoComplete="off"
          className="min-w-0 flex-1 text-sm text-ink outline-none placeholder:text-ink-dim"
        />
        <Button
          type="submit"
          aria-label="Play move"
          disabled={!text.trim() || !game.canPlay}
          className={toolButton}
        >
          <Icon path="M20 5v10H4l5-5m-5 5 5 5" />
        </Button>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-danger">
          Illegal move. Try another square or check the notation.
        </p>
      )}
    </form>
  )
}
