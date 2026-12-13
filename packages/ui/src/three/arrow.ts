import type { Color } from "chess.js"
import * as T from "three"
import type { BoardProps } from "../board/Board"
import { center } from "./camera"
import { texture } from "./table"

const gold = "#ffc44e"
const edge = "#472a13"

function destination() {
  const { ctx, map } = texture(128)
  ctx.scale(128, 128)
  ctx.roundRect(0.06, 0.06, 0.88, 0.88, 0.08)
  ctx.fillStyle = "#ffbd3c61"
  ctx.fill()
  ctx.lineWidth = 0.11
  ctx.strokeStyle = edge
  ctx.stroke()
  ctx.lineWidth = 0.065
  ctx.strokeStyle = gold
  ctx.stroke()
  return map
}

// Draw in square units, leaving space for a rounded tail before the origin.
function paint(ctx: CanvasRenderingContext2D, tip: number) {
  ctx.setTransform(100, 0, 0, 100, 16, 32)
  ctx.clearRect(-0.16, -0.32, 10.24, 0.64)
  const neck = tip - Math.min(0.37, tip * 0.4)
  ctx.beginPath()
  ctx.moveTo(0, -0.075)
  ctx.lineTo(neck, -0.075)
  ctx.lineTo(neck, -0.22)
  ctx.lineTo(tip, 0)
  ctx.lineTo(neck, 0.22)
  ctx.lineTo(neck, 0.075)
  ctx.lineTo(0, 0.075)
  ctx.arc(0, 0, 0.075, Math.PI / 2, 1.5 * Math.PI)
  ctx.closePath()
  ctx.lineJoin = "round"
  ctx.strokeStyle = edge
  ctx.lineWidth = 0.055
  ctx.stroke()
  ctx.fillStyle = gold
  ctx.fill()
}

export function arrowPath(arrow: NonNullable<BoardProps["arrow"]>, side: Color, occupied: boolean) {
  const start = center(arrow.from, side)
  const end = center(arrow.to, side)
  return {
    start,
    end,
    angle: Math.atan2(start.z - end.z, end.x - start.x),
    length: start.distanceTo(end) - (occupied ? 0.36 : 0),
  }
}

export function createMoveArrow(scene: T.Scene) {
  const { map, ctx } = texture(1024, 64)
  const material = new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false })
  const geometry = new T.PlaneGeometry(10.24, 0.64).translate(4.96, 0, 0).rotateX(-Math.PI / 2)
  const path = new T.Mesh(geometry, material)
  // Only the shaft and tip show faintly behind pieces. The frame stays on the wood.
  const ghost = material.clone()
  ghost.depthFunc = T.GreaterDepth
  ghost.opacity = 0.38
  const hidden = new T.Mesh(geometry, ghost)
  hidden.renderOrder = path.renderOrder = 2
  path.add(hidden)
  const target = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({ map: destination(), transparent: true, depthWrite: false }),
  )
  target.rotation.x = -Math.PI / 2
  target.renderOrder = 1
  scene.add(path, target)
  let previous = ""
  return {
    update({ arrow, orientation, pieces }: Pick<BoardProps, "arrow" | "orientation" | "pieces">) {
      path.visible = target.visible = !!arrow && arrow.from !== arrow.to
      if (!arrow || !path.visible) return
      const occupied = pieces.some((p) => p.square === arrow.to)
      const key = arrow.from + arrow.to + orientation + occupied
      if (previous === key) return
      previous = key
      const { start, end, angle, length } = arrowPath(arrow, orientation, occupied)
      path.position.copy(start).setY(0.011)
      path.rotation.y = angle
      target.position.copy(end).setY(0.01)
      paint(ctx, length)
      map.needsUpdate = true
    },
    dispose() {
      scene.remove(path, target)
      geometry.dispose()
      material.dispose()
      ghost.dispose()
      map.dispose()
      target.geometry.dispose()
      target.material.map?.dispose()
      target.material.dispose()
    },
  }
}
