import type { PieceSymbol } from "chess.js"
import * as T from "three"
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"

type Profile = [radius: number, height: number][]

export function turned(points: Profile) {
  return new T.LatheGeometry(
    points.map(([r, y]) => new T.Vector2(r, y)),
    40,
  )
}

export function carved(points: [number, number][], depth: number, bevel: number) {
  const shape = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)))
  return new T.ExtrudeGeometry(shape, {
    depth,
    bevelSegments: 3,
    bevelThickness: bevel,
    bevelSize: bevel,
  }).translate(0, 0, -depth / 2)
}

function ball(radius: number, y: number) {
  return new T.SphereGeometry(radius, 24, 16).translate(0, y, 0)
}

function knight() {
  const head = carved(
    [
      [-0.26, 0.29],
      [-0.25, 0.51],
      [-0.22, 0.72],
      [-0.15, 0.89],
      [-0.04, 1.01],
      [0.08, 1.04],
      [0.12, 1.11],
      [0.15, 0.99],
      [0.19, 0.96],
      [0.21, 0.88],
      [0.35, 0.72],
      [0.34, 0.64],
      [0.26, 0.61],
      [0.17, 0.66],
      [0.08, 0.67],
      [0.045, 0.58],
      [0.085, 0.5],
      [0.21, 0.38],
      [0.24, 0.29],
    ],
    0.155,
    0.047,
  )
  const mane = carved(
    [
      [-0.23, 0.38],
      [-0.34, 0.42],
      [-0.28, 0.51],
      [-0.34, 0.54],
      [-0.26, 0.63],
      [-0.31, 0.68],
      [-0.22, 0.75],
      [-0.25, 0.82],
      [-0.15, 0.87],
      [-0.16, 0.94],
      [-0.05, 0.99],
      [0.04, 1.05],
      [-0.12, 0.68],
    ],
    0.12,
    0.014,
  )
  const eyes = [-1, 1].map((side) => ball(0.034, 0.891).translate(0.128, 0, side * 0.122))
  return [head, mane, ...eyes]
}

function top(type: PieceSymbol): T.BufferGeometry[] {
  switch (type) {
    case "p":
      return [ball(0.213, 0.715)]
    case "n":
      return knight()
    case "b": {
      const cap = turned([
        [0, 0.77],
        [0.17, 0.77],
        [0.21, 0.82],
        [0.225, 0.9],
        [0.2, 0.99],
        [0.14, 1.08],
        [0.042, 1.19],
        [0, 1.19],
      ])
      return [cap, ball(0.065, 1.213)]
    }
    case "r": {
      const crown = turned([
        [0, 0.69],
        [0.27, 0.69],
        [0.3, 0.73],
        [0.3, 0.835],
        [0.208, 0.835],
        [0.208, 0.79],
        [0, 0.79],
      ])
      return [
        crown,
        ...Array.from({ length: 6 }, (_, i) =>
          new RoundedBoxGeometry(0.166, 0.14, 0.094, 2, 0.014)
            .translate(0, 0.898, 0.253)
            .rotateY((i * Math.PI) / 3),
        ),
      ]
    }
    case "q": {
      const crown = turned([
        [0, 0.85],
        [0.16, 0.85],
        [0.21, 0.94],
        [0.26, 1.03],
        [0.2, 1.09],
        [0.15, 1.16],
        [0, 1.205],
      ])
      const tips = Array.from({ length: 9 }, (_, i) => {
        const angle = (i * Math.PI * 2) / 9
        return [
          new T.ConeGeometry(0.078, 0.215, 9)
            .rotateX(0.38)
            .translate(0, 1.115, 0.24)
            .rotateY(angle),
          ball(0.042, 1.22).translate(0, 0, 0.28).rotateY(angle),
        ]
      })
      return [crown, ...tips.flat(), ball(0.091, 1.265)]
    }
    case "k":
      return [
        turned([
          [0, 0.92],
          [0.17, 0.92],
          [0.21, 0.98],
          [0.27, 1.065],
          [0.28, 1.11],
          [0.23, 1.135],
          [0.21, 1.18],
          [0.09, 1.22],
          [0, 1.22],
        ]),
        carved(
          [
            [-0.036, 1.19],
            [0.036, 1.19],
            [0.036, 1.32],
            [0.13, 1.32],
            [0.13, 1.395],
            [0.036, 1.395],
            [0.036, 1.51],
            [-0.036, 1.51],
            [-0.036, 1.395],
            [-0.13, 1.395],
            [-0.13, 1.32],
            [-0.036, 1.32],
          ],
          0.07,
          0.012,
        ),
      ]
  }
}

function body(type: PieceSymbol) {
  const base: Profile = [
    [0, 0.008],
    [0.322, 0.008],
    [0.352, 0.019],
    [0.368, 0.045],
    [0.368, 0.073],
    [0.353, 0.105],
    [0.31, 0.137],
    [0.305, 0.163],
    [0.324, 0.179],
    [0.32, 0.2],
    [0.275, 0.226],
  ]
  const height = { p: 0.535, b: 0.755, n: 0.3, r: 0.67, q: 0.865, k: 0.93 }[type]
  const neck = type === "n" ? 0.26 : type === "r" ? 0.215 : 0.126
  const rim = type === "n" || type === "r" ? 0.29 : 0.228
  const stem: Profile = [
    [0.236, 0.268],
    [neck, 0.28 + (height - 0.28) * 0.6],
    [neck, height - 0.068],
    [rim - 0.035, height - 0.039],
    [rim, height - 0.019],
    [rim, height + 0.014],
    [rim - 0.046, height + 0.044],
    [0, height + 0.044],
  ]
  const parts = [turned([...base, ...stem]), ...top(type)]
  return mergeGeometries(parts.map((part) => (part.index ? part.toNonIndexed() : part)))
}

export function sculptPieces() {
  const ivory = new T.MeshPhongMaterial({ color: 0xf4e4ce, specular: 0x7d7069, shininess: 38 })
  const ebony = new T.MeshPhongMaterial({ color: 0x373447, specular: 0x7a7795, shininess: 32 })
  const brass = new T.MeshPhongMaterial({ color: 0xc18b49, specular: 0xffdfac, shininess: 34 })
  const shapes = new Map<PieceSymbol, T.BufferGeometry>()
  const ring = turned([
    [0.322, 0.124],
    [0.337, 0.131],
    [0.337, 0.151],
    [0.309, 0.161],
  ])
  const arc = Array.from({ length: 25 }, (_, i) => {
    const t = (i * Math.PI) / 24
    const y = 0.92 + 0.16 * Math.sin(t)
    const r = y < 0.99 ? 0.2 + ((0.99 - y) * 0.025) / 0.09 : 0.14 + ((1.08 - y) * 0.06) / 0.09
    const x = -0.14 * Math.sin(t)
    return new T.Vector3(x, y, Math.sign(Math.cos(t)) * Math.sqrt(Math.max(0, r * r - x * x)))
  })
  const groove = new T.TubeGeometry(new T.CatmullRomCurve3(arc), 32, 0.016, 8)
  const cut = new T.MeshPhongMaterial({ color: 0x392433 })
  function make(type: PieceSymbol, white: boolean) {
    const geometry = shapes.get(type) ?? body(type)
    shapes.set(type, geometry)
    const mesh = new T.Mesh(geometry, white ? ivory : ebony)
    mesh.castShadow = true
    const trim = new T.Mesh(ring, brass)
    const size = type === "p" ? 0.82 : type === "k" || type === "q" ? 1.06 : 1
    mesh.scale.set(size, 1, size)
    mesh.add(trim)
    if (type === "b") {
      const slit = new T.Mesh(groove, cut)
      mesh.add(slit)
    }
    return mesh
  }
  return {
    make,
    dispose() {
      for (const g of shapes.values()) g.dispose()
      ring.dispose()
      groove.dispose()
      cut.dispose()
      ivory.dispose()
      ebony.dispose()
      brass.dispose()
    },
  }
}
