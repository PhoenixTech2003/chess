"use dom"

import type { BoardTheme } from "@chess/game"
import { cameraCommands } from "@chess/ui/camera-commands"
import { createScene } from "@chess/ui/three"
import type { Square } from "chess.js"
import { useLayoutEffect, useRef } from "react"
import type { BoardProps } from "./Board"

type Position = Pick<
  BoardProps,
  | "pieces"
  | "orientation"
  | "selected"
  | "targets"
  | "lastMove"
  | "check"
  | "droppedId"
  | "arrow"
  | "mark"
>
type Props = {
  position: Position
  theme: BoardTheme
  medieval: boolean
  draggable: Square[]
  onPress: (square: Square) => Promise<void>
  onDrop: (from: Square, to: Square) => Promise<void>
  onUnavailable: () => Promise<void>
  onReady: () => Promise<void>
  dom?: import("expo/dom").DOMProps
}

export default function Board3D({
  position,
  theme,
  medieval,
  draggable,
  onPress,
  onDrop,
  onUnavailable,
  onReady,
}: Props) {
  const suggestion = position.arrow && `${position.arrow.from} → ${position.arrow.to}`
  const viewport = useRef<HTMLDivElement>(null)
  const grid = useRef<HTMLDivElement>(null)
  const scene = useRef<ReturnType<typeof createScene> | null>(null)
  const unavailable = useRef(onUnavailable)
  const ready = useRef(onReady)
  useLayoutEffect(() => {
    if (!viewport.current || !grid.current) return
    try {
      scene.current = createScene(viewport.current, grid.current, true)
      void ready.current()
    } catch {
      void unavailable.current()
    }
    return () => {
      scene.current?.dispose()
      scene.current = null
    }
  }, [])
  useLayoutEffect(() => {
    scene.current?.update(
      {
        ...position,
        label: "Chess board",
        canDrag: (piece) => draggable.includes(piece.square),
        onSquarePress: onPress,
        onPieceDrop: onDrop,
      },
      theme,
      medieval,
    )
  })
  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        display: "flex",
        flexDirection: "column",
        background: "#1a2130",
        userSelect: "none",
      }}
    >
      <style>{css}</style>
      <div
        ref={viewport}
        style={{
          position: "relative",
          overflow: "hidden",
          flex: 1,
          minHeight: 0,
          touchAction: "none",
        }}
      >
        <div
          ref={grid}
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: 800,
            height: 800,
            transformOrigin: "0 0",
            pointerEvents: "none",
          }}
        >
          <Annotations {...position} />
        </div>
      </div>
      <div style={{ display: "flex", justifyContent: "center", height: 44 }}>
        {suggestion && <output aria-label="Suggested move">{suggestion}</output>}
        {cameraCommands.map(([action, label, path]) => (
          <button
            key={action}
            type="button"
            aria-label={label}
            onClick={() => scene.current?.action(action)}
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d={path} />
            </svg>
          </button>
        ))}
      </div>
    </div>
  )
}

function Annotations({ orientation, targets, pieces }: Position) {
  function center(square: Square) {
    const x = (square.charCodeAt(0) - 97) * 100 + 50
    const y = 850 - Number(square[1]) * 100
    return orientation === "w" ? { x, y } : { x: 800 - x, y: 800 - y }
  }
  return (
    <svg width="800" height="800" aria-hidden="true">
      {targets?.map((square) => {
        const { x, y } = center(square)
        const occupied = pieces.some((p) => p.square === square)
        return (
          <circle
            key={square}
            cx={x}
            cy={y}
            r={occupied ? 44 : 15}
            fill={occupied ? "none" : "#182132"}
            stroke="#182132"
            strokeWidth={occupied ? 9 : 0}
            opacity=".55"
          />
        )
      })}
    </svg>
  )
}

const css = `
body { margin: 0; overflow: hidden; }
canvas { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
output {
  align-self: center;
  padding-inline: 6px;
  color: #ffce6d;
  font: 700 14px system-ui, sans-serif;
  white-space: nowrap;
}
button {
  border: 0;
  color: #f0d395;
  background: transparent;
  flex: 1;
  max-width: 54px;
  padding: 0;
  display: grid;
  place-items: center;
  touch-action: manipulation;
}
button:active { background: #ffffff20; border-radius: 12px; }
`
