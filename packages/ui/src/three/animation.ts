import type { TrackedPiece } from "@chess/game"
import type { PieceSymbol } from "chess.js"
import * as T from "three"
import type { Expression } from "./characters"

export function moveEvent(before: readonly TrackedPiece[], after: readonly TrackedPiece[]) {
  if (!before.length || before.length < after.length || before.length - after.length > 1)
    return null
  const next = new Map(after.map((p) => [p.id, p]))
  const moved = before.filter((p) => next.has(p.id) && next.get(p.id)?.square !== p.square)
  const castle =
    moved.length === 2 && moved.some((p) => p.type === "k") && moved.some((p) => p.type === "r")
  const actor = castle ? moved.find((p) => p.type === "k") : moved[0]
  if (
    !actor ||
    (!castle && moved.length !== 1) ||
    after.some((p) => !before.some((old) => old.id === p.id))
  )
    return null
  const piece = next.get(actor.id)
  if (!piece) return null
  return {
    piece,
    captured: before.find((p) => !next.has(p.id)),
    promoted: actor.type !== piece.type,
  }
}

export const flightTime = { p: 240, r: 235, n: 345, b: 265, q: 285, k: 280 }
const jump = { p: 0.175, r: 0.065, n: 0.8, b: 0.16, q: 0.21, k: 0.14 }
export type Figure = {
  piece: TrackedPiece
  mesh: T.Mesh
  pose?: (time: number, mood: Expression, focus: T.Vector3 | null, reduce: boolean) => boolean
  shadow: T.Mesh
  start: T.Vector3
  end: T.Vector3
  since: number
  duration: number
  reaction: number
}

export function movePose(type: PieceSymbol, t: number) {
  const air = Math.sin(Math.PI * t)
  return {
    progress: t * t * (3 - 2 * t),
    lift: jump[type] * 4 * t * (1 - t),
    lean: type === "n" ? -0.16 * air : 0,
  }
}

export function animateFigure(
  f: Figure,
  time: number,
  selected: boolean,
  held: boolean,
  check: boolean,
  medieval: boolean,
  reduce: boolean,
) {
  const { type, color } = f.piece
  const { mesh } = f
  const t =
    held || reduce || !f.duration ? 1 : T.MathUtils.clamp((time - f.since) / f.duration, 0, 1)
  const moving = t < 1
  let lean = 0
  const reacting = medieval && !reduce && time - f.reaction < 475
  const active = moving || reacting
  const mood: Expression = check
    ? "check"
    : selected || held || moving || (reacting && time >= f.reaction)
      ? "ready"
      : "look"
  if (!held) {
    const point = mesh.position
    if (moving) {
      const pose = movePose(type, t)
      point.lerpVectors(f.start, f.end, pose.progress)
      point.y += pose.lift
      lean = pose.lean
    } else point.copy(f.end)
    if (selected) point.y += 0.08
  }
  mesh.rotation.set(
    lean,
    !medieval && type === "n" ? (color === "w" ? 0.33 : Math.PI + 0.33) : 0,
    0,
  )
  f.shadow.position.copy(mesh.position).setY(0.008)
  f.shadow.scale.setScalar((type === "p" ? 0.8 : 1) / (1 + mesh.position.y))
  return { active, mood }
}
