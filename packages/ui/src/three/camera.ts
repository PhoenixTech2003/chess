import type { Color, Square } from "chess.js"
import * as T from "three"
import { squareAt } from "../board/geometry"

export function center(square: Square, side: Color) {
  const sign = side === "w" ? 1 : -1
  return new T.Vector3(
    sign * ("abcdefgh".indexOf(square[0] ?? "a") - 3.5),
    0,
    sign * (4.5 - Number(square[1])),
  )
}

export function boardCamera(viewport: HTMLElement, grid: HTMLElement, fitOnRotate = false) {
  const camera = new T.PerspectiveCamera(30, 1, 0.1, 80)
  const ray = new T.Raycaster()
  const floor = new T.Plane(new T.Vector3(0, 1, 0), 0)
  const anchor = new T.Vector2()
  let yaw = 0,
    pitch = 48,
    zoom = 1,
    pulse = 0

  function fit() {
    const w = viewport.clientWidth,
      h = viewport.clientHeight
    if (!w || !h) return
    const angle = T.MathUtils.degToRad(pitch)
    const radius = 26
    camera.position.setFromSphericalCoords(radius, Math.PI / 2 - angle, yaw)
    camera.lookAt(0, 0, 0)
    camera.aspect = w / h
    camera.zoom = 1
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    const bounds = new T.Box3()
    for (const i of [-1, 1])
      for (const j of [-1, 1]) {
        for (const [r, y] of [
          [4.46, -0.4],
          [4.46, 0],
          [3.77, 1.72],
        ] as const)
          bounds.expandByPoint(new T.Vector3(i * r, y, j * r).project(camera))
      }
    const size = bounds.getSize(new T.Vector3())
    const offset = bounds.getCenter(new T.Vector3())
    camera.zoom = (1.97 * zoom * (1 + pulse)) / Math.max(size.x, size.y)
    camera.updateProjectionMatrix()
    camera.projectionMatrix.elements[8] = offset.x * camera.zoom + anchor.x
    camera.projectionMatrix.elements[9] = offset.y * camera.zoom + anchor.y
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()

    // Project the same 800px keyboard grid, annotations and coach arrows onto the tabletop.
    const css = new T.Matrix4()
      .set(w / 2, 0, 0, w / 2, 0, -h / 2, 0, h / 2, 0, 0, 1, 0, 0, 0, 0, 1)
      .multiply(camera.projectionMatrix)
      .multiply(camera.matrixWorldInverse)
      .multiply(new T.Matrix4().set(0.01, 0, 0, -4, 0, 0, 1, 0, 0, 0.01, 0, -4, 0, 0, 0, 1))
    const m = css.elements
    m[2] = m[6] = m[14] = m[8] = m[9] = m[11] = 0
    m[10] = 1
    grid.style.transform = `matrix3d(${m.join(",")})`
  }

  function cursor(e: MouseEvent) {
    const rect = viewport.getBoundingClientRect()
    return new T.Vector2(
      ((e.clientX - rect.left) * 2) / rect.width - 1,
      1 - ((e.clientY - rect.top) * 2) / rect.height,
    )
  }

  function pick(e: PointerEvent, side: Color) {
    ray.setFromCamera(cursor(e), camera)
    const point = ray.ray.intersectPlane(floor, new T.Vector3())
    const square =
      point && Math.abs(point.x) < 4 && Math.abs(point.z) < 4
        ? squareAt({ col: Math.floor(point.x + 4), row: Math.floor(point.z + 4) }, side)
        : null
    return { square, point, ray }
  }

  return {
    camera,
    fit,
    pick,
    setPulse(value: number) {
      if (value === pulse) return
      pulse = value
      fit()
    },
    rotate(dx: number, dy: number) {
      if (fitOnRotate && zoom > 1) {
        zoom = 1
        anchor.set(0, 0)
      }
      yaw -= (dx * 5) / viewport.clientWidth
      pitch = T.MathUtils.clamp(pitch + (dy * 95) / viewport.clientHeight, 26, 89)
      fit()
    },
    magnify(scale: number, event?: WheelEvent) {
      const next = T.MathUtils.clamp(zoom * scale, 0.72, 1.65)
      const delta = next / zoom - 1
      if (event) anchor.addScaledVector(cursor(event).add(anchor), delta)
      const limit = Math.max(0, next - 1)
      anchor.clampScalar(-limit, limit)
      zoom = next
      fit()
    },
    reset(top: boolean, medieval = false) {
      pitch = top ? 86 : medieval ? 53 : 48
      yaw = 0
      zoom = 1
      anchor.set(0, 0)
      fit()
    },
  }
}
