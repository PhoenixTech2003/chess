import { expect, test } from "bun:test"
import { SQUARES } from "chess.js"
import { Matrix4, Mesh, Vector3 } from "three"
import { arrowPath } from "../src/three/arrow"
import { boardCamera, center } from "../src/three/camera"
import { ratingPlacement } from "../src/three/rating"

function setup(fitOnRotate = false) {
  const viewport = {
    clientWidth: 782,
    clientHeight: 605,
    getBoundingClientRect() {
      return { left: 84, top: 160, width: this.clientWidth, height: this.clientHeight }
    },
  }
  const grid = { style: { transform: "" } }
  const view = boardCamera(viewport as HTMLElement, grid as HTMLElement, fitOnRotate)
  view.fit()
  return { view, grid, viewport }
}

test("the projected keyboard grid and 3D mouse picking agree on both sides", () => {
  const { view, grid, viewport } = setup()
  function verify() {
    const css = new Matrix4().fromArray(grid.style.transform.slice(9, -1).split(",").map(Number))
    for (const side of ["w", "b"] as const) {
      for (const [i, square] of SQUARES.entries()) {
        const index = side === "w" ? i : 63 - i
        const { x, y } = new Vector3(
          (index % 8) * 100 + 50,
          Math.floor(index / 8) * 100 + 50,
          0,
        ).applyMatrix4(css)
        const event = { clientX: x + 84, clientY: y + 160 } as PointerEvent
        expect(view.pick(event, side).square).toBe(square)
      }
    }
  }
  verify()
  view.rotate(-107, -230)
  verify()
  view.magnify(1.35, { clientX: 280, clientY: 330 } as WheelEvent)
  verify()
  const beforeImpact = grid.style.transform
  view.setPulse(0.014)
  expect(grid.style.transform).not.toBe(beforeImpact)
  verify()
  view.setPulse(0)
  expect(grid.style.transform).toBe(beforeImpact)
  viewport.clientWidth = 450
  viewport.clientHeight = 450
  view.fit()
  verify()
  view.reset(false, true)
  verify()
  view.reset(true)
  verify()
  view.rotate(450, 90)
  verify()
})

test("reset returns to the original framing after zoom and orbit", () => {
  const { view, grid } = setup()
  const initial = grid.style.transform
  view.rotate(210, 140)
  view.magnify(1.45, { clientX: 100, clientY: 180 } as WheelEvent)
  expect(grid.style.transform).not.toBe(initial)
  view.reset(false)
  expect(grid.style.transform).toBe(initial)
  expect(view.pick({ clientX: 85, clientY: 161 } as PointerEvent, "w").square).toBeNull()
})

test("puzzle rotation fits the frame and pieces after zooming in off centre", () => {
  const { view, viewport } = setup(true)
  for (const [width, height] of [
    [948, 716],
    [565, 474],
    [320, 276],
    [390, 346],
    [430, 386],
    [680, 900],
  ] as const) {
    viewport.clientWidth = width
    viewport.clientHeight = height
    for (const pitch of [-height, height * 0.28, height]) {
      view.reset(false, true)
      view.rotate(0, pitch)
      for (let step = 0; step < 24; step++) {
        view.magnify(1.55, { clientX: 90, clientY: 180 } as WheelEvent)
        view.rotate((width * Math.PI) / 60, 0)
        view.setPulse(step % 2 ? 0.014 : 0)
        for (const x of [-1, 1])
          for (const z of [-1, 1]) {
            for (const [r, y] of [
              [4.44, -0.37],
              [4.44, 0],
              [3.77, 1.65],
            ] as const) {
              const point = new Vector3(x * r, y, z * r).project(view.camera)
              expect(Math.max(Math.abs(point.x), Math.abs(point.y))).toBeLessThan(1)
            }
          }
      }
    }
  }
})

test("floating ratings stay readable at the edges across both orientations and camera angles", () => {
  const { view, viewport } = setup()
  for (const [width, height] of [
    [320, 276],
    [844, 700],
  ] as const) {
    viewport.clientWidth = width
    viewport.clientHeight = height
    for (const pitch of [-height, 0, height]) {
      view.reset(false)
      view.rotate(0, pitch)
      for (let step = 0; step < 12; step++) {
        view.rotate((width * Math.PI) / 30, 0)
        for (const square of ["a1", "h1", "a8", "h8", "e5"] as const) {
          for (const side of ["w", "b"] as const) {
            const badge = ratingPlacement(view.camera, viewport, center(square, side), 1.6, [])
            if (!badge) throw new Error(`Missing rating at ${square}`)
            const { x, y, size } = badge
            expect(size).toBeGreaterThanOrEqual(24)
            expect(Math.min(x, y, width - x, height - y)).toBeGreaterThan(size / 2)
          }
        }
      }
    }
  }
})

test("ratings avoid a nearby piece and disappear when zoomed off screen", () => {
  const { view, viewport } = setup()
  const base = center("d4", "w")
  const mesh = new Mesh()
  mesh.position.copy(base).add(new Vector3(0.4, 0, -0.8))
  expect(ratingPlacement(view.camera, viewport, base, 1, [])?.side).toBe(1)
  expect(ratingPlacement(view.camera, viewport, base, 1, [{ mesh }])?.side).toBe(-1)
  view.magnify(1.65)
  expect(ratingPlacement(view.camera, viewport, center("h1", "w"), 1, [])).toBeNull()
})

test("gold arrows end inside the indicated square from either side, stopping at a capture's base", () => {
  const { view, viewport } = setup()
  for (const side of ["w", "b"] as const) {
    for (const arrow of [
      { from: "e4", to: "e5" },
      { from: "h8", to: "a1" },
      { from: "f3", to: "d4" },
      { from: "a6", to: "h6" },
    ] as const) {
      for (const occupied of [false, true]) {
        const { start, end, angle, length } = arrowPath(arrow, side, occupied)
        const tip = new Vector3(length, 0, 0).applyAxisAngle(new Vector3(0, 1, 0), angle).add(start)
        expect(tip.distanceTo(end)).toBeCloseTo(occupied ? 0.36 : 0)
        for (const pitch of [-500, 500]) {
          view.rotate(170, pitch)
          const p = tip.clone().project(view.camera)
          const event = {
            clientX: 84 + ((p.x + 1) * viewport.clientWidth) / 2,
            clientY: 160 + ((1 - p.y) * viewport.clientHeight) / 2,
          } as PointerEvent
          expect(view.pick(event, side).square).toBe(arrow.to)
        }
      }
    }
  }
})
