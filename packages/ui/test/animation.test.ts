import { expect, test } from "bun:test"
import { applyTrackedMove, trackPieces } from "@chess/game"
import { Chess } from "chess.js"
import * as T from "three"
import { animateFigure, type Figure, moveEvent, movePose } from "../src/three/animation"
import { createCharacters } from "../src/three/characters"

function event(fen: string, san: string) {
  const chess = new Chess(fen)
  const before = trackPieces(chess)
  return moveEvent(before, applyTrackedMove(before, chess.move(san)))
}

test("a castling landing belongs to the king and has no capture", () => {
  const result = event("4k3/8/8/8/8/8/8/4K2R w K - 0 1", "O-O")
  expect(result?.piece.type).toBe("k")
  expect(result?.piece.square).toBe("g1")
  expect(result?.captured).toBeUndefined()
})

test("the departing piece can be on a different square after en passant", () => {
  const result = event("4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 2", "exd6")
  expect(result?.piece.square).toBe("d6")
  expect(result?.captured?.square).toBe("d5")
})

test("capture and promotion use one landing and one departing piece", () => {
  const result = event("r3k3/1P6/8/8/8/8/8/4K3 w - - 0 1", "bxa8=N")
  expect(result?.piece.type).toBe("n")
  expect(result?.promoted).toBe(true)
  expect(result?.captured?.type).toBe("r")
})

test("a reset or a position loaded from scratch does not trigger a capture", () => {
  const chess = new Chess()
  const before = trackPieces(chess)
  expect(moveEvent([], before)).toBeNull()
  expect(moveEvent(before, before)).toBeNull()
  chess.move("e4")
  chess.move("e5")
  expect(moveEvent(before, trackPieces(chess))).toBeNull()
})

test("moves end on the destination and reduced motion skips flight and reactions", () => {
  const f: Figure = {
    piece: { id: "wn", square: "f3", color: "w", type: "n" },
    mesh: new T.Mesh(),
    shadow: new T.Mesh(),
    start: new T.Vector3(1, 0, 3),
    end: new T.Vector3(0, 0, 1),
    since: 0,
    duration: 340,
    reaction: 340,
  }
  expect(movePose("n", 0.5).lift).toBeGreaterThan(movePose("p", 0.5).lift)
  for (const time of [160, 400]) {
    const frame = animateFigure(f, time, false, false, false, true, true)
    expect(frame.active).toBe(false)
    expect(frame.mood).toBe("look")
    expect(f.mesh.position.equals(f.end)).toBe(true)
  }
  expect(animateFigure(f, 170, false, false, false, true, false).active).toBe(true)
  expect(f.mesh.position.y).toBeGreaterThan(0.7)
  expect(animateFigure(f, 900, false, false, false, true, false).active).toBe(false)
  expect(f.mesh.position.equals(f.end)).toBe(true)
})

test("each court piece has its own moving joints and no camera-facing sprites", () => {
  const characters = createCharacters()
  try {
    for (const piece of trackPieces(new Chess())) {
      const a = characters.make(piece)
      const b = characters.make(piece)
      expect(a.mesh.geometry).toBe(b.mesh.geometry)
      expect(a.mesh.children[0]).not.toBe(b.mesh.children[0])
      a.mesh.traverse((node) => expect(node).toBeInstanceOf(T.Mesh))
      a.pose(100, "ready", new T.Vector3(3, 0, 0), false)
      expect(a.mesh.children[0]?.rotation.y).not.toBe(b.mesh.children[0]?.rotation.y)
      const box = new T.Box3().setFromObject(a.mesh, true)
      expect(box.max.y).toBeGreaterThan(0.7)
      expect(box.max.x - box.min.x).toBeLessThan(1)
    }
  } finally {
    characters.dispose()
  }
})

test("the court only follows nearby moves and faces inward from either flank", () => {
  const characters = createCharacters()
  try {
    const piece = { id: "n", square: "b1", type: "n", color: "w" } as const
    for (const x of [-2.5, 2.5]) {
      const knight = characters.make(piece)
      knight.mesh.position.x = x
      knight.pose(100, "look", null, false)
      const head = knight.mesh.children[0]
      if (!head) throw new Error("Missing knight head")
      const rest = head.rotation.y
      expect(Math.sign(rest)).toBe(-Math.sign(x))
      knight.pose(200, "look", new T.Vector3(-x, 0, 0), false)
      expect(head.rotation.y).toBe(rest)
      knight.pose(300, "look", new T.Vector3(x + 1, 0, 0), false)
      expect(head.rotation.y).toBeGreaterThan(rest)
      knight.pose(400, "ready", new T.Vector3(x + 1, 0, 0), true)
      expect(head.rotation.y).toBe(rest)
    }
  } finally {
    characters.dispose()
  }
})
