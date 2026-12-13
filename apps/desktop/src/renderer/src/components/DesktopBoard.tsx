import { Board, type BoardProps } from "@chess/ui"
import { cameraCommands as commands } from "@chess/ui/camera-commands"
import type { createScene } from "@chess/ui/three"
import { Button } from "@ui-sdk/react/button"
import { toast } from "@ui-sdk/react/toast"
import { useLayoutEffect, useRef, useState } from "react"
import { useSettings } from "../settings"
import { Icon } from "./AppHeader"

export function DesktopBoard({
  fitOnRotate = false,
  ...props
}: BoardProps & { fitOnRotate?: boolean }) {
  const { settings, update } = useSettings()
  const viewport = useRef<HTMLDivElement>(null)
  const grid = useRef<HTMLDivElement>(null)
  const [scene, setScene] = useState<ReturnType<typeof createScene> | null>(null)
  const in3D = settings.board3D
  useLayoutEffect(() => {
    if (!in3D) return
    let active = true
    let instance: ReturnType<typeof createScene> | undefined
    import("@chess/ui/three")
      .then(({ createScene }) => {
        if (!active || !viewport.current || !grid.current) return
        instance = createScene(viewport.current, grid.current, fitOnRotate)
        setScene(instance)
      })
      .catch(() => {
        if (!active) return
        toast("3D couldn’t start", { description: "Check that WebGL is available on this device." })
        void update({ board3D: false })
      })
    return () => {
      active = false
      instance?.dispose()
      setScene(null)
    }
  }, [in3D, update, fitOnRotate])
  useLayoutEffect(() => {
    if (in3D) scene?.update(props, settings.boardTheme, settings.medievalPieces)
  })
  return (
    <div
      className={in3D ? "board-3d" : undefined}
      data-medieval={in3D && settings.medievalPieces ? "" : undefined}
    >
      <div
        ref={viewport}
        className="board-viewport"
        onClickCapture={(e) => {
          if (in3D && e.detail > 0) e.stopPropagation()
        }}
      >
        <div ref={grid} className="board-grid" hidden={in3D && !scene}>
          <Board
            {...props}
            projected={in3D}
            showCoordinates={!in3D && props.showCoordinates !== false}
          />
        </div>
      </div>
      {in3D && (
        <div className="camera-bar">
          {props.arrow ? (
            <output aria-label="Suggested move">
              {props.arrow.from} → {props.arrow.to}
            </output>
          ) : (
            <span title="Shift-drag anywhere to orbit, including over pieces">
              Drag to orbit · Scroll to zoom
            </span>
          )}
          {commands.map(([command, name, path]) => (
            <Button
              key={command}
              aria-label={name}
              title={name}
              disabled={!scene}
              onClick={() => scene?.action(command)}
            >
              <Icon path={path} size={17} />
            </Button>
          ))}
        </div>
      )}
    </div>
  )
}
