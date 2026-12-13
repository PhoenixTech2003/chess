import { RATING_COLORS, RATING_MARK } from "@chess/game"
import type { Color } from "chess.js"
import * as T from "three"
import type { BoardProps } from "../board/Board"
import type { Figure } from "./animation"
import { center } from "./camera"

// Keep the mark upright and legible even when looking almost along the table.
export function ratingPlacement(
  camera: T.PerspectiveCamera,
  viewport: Pick<HTMLElement, "clientWidth" | "clientHeight">,
  base: T.Vector3,
  pieceHeight: number,
  figures: Iterable<Pick<Figure, "mesh">>,
  preferred = 1,
) {
  const { clientWidth: width, clientHeight: height } = viewport
  const point = base.clone()
  point.y += pieceHeight * 0.88
  point.applyMatrix4(camera.matrixWorldInverse)
  const squareSize = (height * camera.projectionMatrix.elements[5]) / (-2 * point.z)
  point.applyMatrix4(camera.projectionMatrix)
  if (!width || !height || Math.abs(point.x) > 1 || point.y < -1) return null
  if (point.y > 1 && base.clone().project(camera).y > 1) return null
  const size = T.MathUtils.clamp(squareSize * 0.54, 24, 46)
  const margin = size / 2 + 4
  const offset = Math.max(squareSize * 0.36, size * 0.62)
  const x = ((1 + point.x) * width) / 2
  const y = T.MathUtils.clamp(((1 - point.y) * height) / 2 - size * 0.48, margin, height - margin)

  // Prefer the clearer shoulder, keeping the current side when the gap is small.
  let left = size
  let right = size
  for (const { mesh } of figures) {
    if (mesh.position === base) continue
    point.copy(mesh.position)
    point.y += 0.55
    point.project(camera)
    const dx = ((1 + point.x) * width) / 2 - x
    const dy = ((1 - point.y) * height) / 2 - y
    left = Math.min(left, Math.hypot(dx + offset, dy))
    right = Math.min(right, Math.hypot(dx - offset, dy))
  }
  let side = preferred
  if (x - offset < margin) side = 1
  else if (x + offset > width - margin) side = -1
  else if (Math.abs(left - right) > size * 0.2) side = right > left ? 1 : -1
  return { x: x + side * offset, y, size, side }
}

export function createRating(scene: T.Scene, viewport: HTMLElement) {
  const ring = new T.Mesh(
    new T.RingGeometry(0.39, 0.46, 64),
    new T.MeshBasicMaterial({ transparent: true, depthWrite: false }),
  )
  ring.rotation.x = -Math.PI / 2
  scene.add(ring)

  // A screen-facing layer above the projected arrow. The ring stays in the scene.
  const badge = document.createElement("div")
  badge.setAttribute("role", "img")
  badge.style.cssText = `
    position:absolute; top:0; left:0; pointer-events:none; display:grid; place-items:center;
    box-sizing:border-box; border:0.09em solid #121c2a; border-radius:50%;
    color:#101a28; font:900 1px/1 system-ui,sans-serif;
    background-image:linear-gradient(#ffffff36, transparent 65%);
    box-shadow:inset 0 1px 0 #ffffff80, inset 0 -2px 0 #0002, 0 2px 5px #07101d80;
  `
  viewport.append(badge)
  let key = ""
  let shoulder = 1
  let figure: Figure | undefined
  let height = 0
  return {
    update(mark: BoardProps["mark"], side: Color, target: Figure | undefined, reduce: boolean) {
      const label = mark && RATING_MARK[mark.rating]
      ring.visible = !!label
      if (!mark || !label) {
        key = ""
        height = 0
        figure = undefined
        badge.style.visibility = "hidden"
        return
      }
      ring.position.copy(center(mark.square, side)).setY(0.012)
      if (figure !== target) {
        figure = target
        height = target ? new T.Box3().setFromObject(target.mesh).max.y - target.mesh.position.y : 0
      }
      const next = mark.square + mark.rating
      if (key === next) return
      shoulder = 1
      key = next
      ring.material.color.set(RATING_COLORS[mark.rating])
      badge.style.backgroundColor = RATING_COLORS[mark.rating]
      badge.textContent = label
      badge.setAttribute("aria-label", `${mark.rating} on ${mark.square}`)
      if (!reduce) {
        badge.animate(
          [
            { scale: "0.55", opacity: 0 },
            { scale: "1.08", opacity: 1, offset: 0.65 },
            { scale: "1" },
          ],
          { duration: 280, easing: "ease-out" },
        )
      }
    },
    draw(camera: T.PerspectiveCamera, figures: Iterable<Figure>) {
      if (!ring.visible) return
      const placement = ratingPlacement(
        camera,
        viewport,
        figure?.mesh.position ?? ring.position,
        height,
        figures,
        shoulder,
      )
      badge.style.visibility = placement ? "visible" : "hidden"
      if (!placement) return
      shoulder = placement.side
      const { x, y, size } = placement
      badge.style.width = badge.style.height = `${size}px`
      badge.style.fontSize = `${size * (badge.textContent?.length === 1 ? 0.65 : 0.51)}px`
      badge.style.transform = `translate3d(${x - size / 2}px, ${y - size / 2}px, 0)`
    },
    dispose() {
      badge.remove()
      scene.remove(ring)
      ring.geometry.dispose()
      ring.material.dispose()
    },
  }
}
