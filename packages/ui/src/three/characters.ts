import type { TrackedPiece } from "@chess/game"
import type { PieceSymbol } from "chess.js"
import * as T from "three"
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js"
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import { carved, turned } from "./pieces"

const gold = 0xbf8e47,
  ink = 0x141311
const height = { p: 0.489, r: 0.64, n: 0.265, b: 0.712, q: 0.814, k: 0.882 }
const radius = { p: 0.278, r: 0.353, n: 0.336, b: 0.331, q: 0.353, k: 0.374 }
// Bake each rigid part into a single mesh. Clones share geometry but keep independent joints.
class Carving {
  parts: T.BufferGeometry[] = []
  add(color: number, g: T.BufferGeometry, x = 0, y = 0, z = 0) {
    if (!g.index) g.setIndex(Array.from({ length: g.getAttribute("position").count }, (_, i) => i))
    g.deleteAttribute("uv")
    const tint = new T.Color(color)
    const colors = new Float32Array(g.getAttribute("position").count * 3)
    for (let i = 0; i < colors.length; i += 3) tint.toArray(colors, i)
    g.setAttribute("color", new T.BufferAttribute(colors, 3))
    this.parts.push(g.translate(x, y, z))
  }
  oval(color: number, x: number, y: number, z: number, w: number, h: number, d: number, tilt = 0) {
    this.add(color, new T.SphereGeometry(1, 24, 16).scale(w, h, d).rotateX(tilt), x, y, z)
  }
  band(color: number, y: number, r: number, thickness: number) {
    this.add(color, new T.TorusGeometry(r, thickness, 8, 40).rotateX(Math.PI / 2), 0, y)
  }
  mesh(material: T.Material) {
    const mesh = new T.Mesh(mergeGeometries(this.parts), material)
    mesh.castShadow = true
    mesh.receiveShadow = true
    return mesh
  }
}

function pedestal(body: Carving, type: PieceSymbol, stone: number) {
  const r = radius[type],
    neck = height[type]
  body.add(
    stone,
    turned([
      [0, 0.008],
      [r - 0.021, 0.008],
      [r, 0.024],
      [r, 0.051],
      [r - 0.01, 0.072],
      [r - 0.026, 0.086],
      [r - 0.056, 0.098],
      [r - 0.056, 0.127],
      [r - 0.032, 0.146],
      [r - 0.034, 0.161],
      [r - 0.055, 0.178],
      [r - 0.079, 0.188],
      [0, 0.188],
    ]),
  )
  body.band(gold, 0.113, r - 0.052, 0.016)
  if (type === "r" || type === "n") return
  const rim = type === "p" ? 0.173 : type === "k" ? 0.239 : 0.213
  const waist = type === "p" ? 0.096 : 0.118
  const h = neck - 0.18
  body.add(
    stone,
    turned([
      [0, 0.162],
      [r - 0.061, 0.162],
      [r - 0.081, 0.205],
      [r - 0.109, 0.18 + h * 0.145],
      [waist + 0.036, 0.18 + h * 0.31],
      [waist + 0.008, 0.18 + h * 0.5],
      [waist, 0.18 + h * 0.55],
      [waist + 0.008, neck - 0.127],
      [rim - 0.046, neck - 0.095],
      [rim - 0.043, neck - 0.079],
      [rim - 0.057, neck - 0.066],
      [rim - 0.031, neck - 0.049],
      [rim, neck - 0.03],
      [rim, neck - 0.014],
      [rim - 0.021, neck + 0.004],
      [0, neck + 0.004],
    ]),
  )
  body.band(gold, neck - 0.079, rim - 0.044, 0.01)
}

function guard(head: Carving, stone: number) {
  head.add(
    stone,
    turned([
      [0, -0.058],
      [0.098, -0.058],
      [0.138, -0.012],
      [0.163, 0.032],
      [0.166, 0.074],
      [0.152, 0.109],
      [0.151, 0.146],
      [0.181, 0.153],
      [0.176, 0.19],
      [0.16, 0.229],
      [0.127, 0.267],
      [0.081, 0.293],
      [0.025, 0.314],
      [0, 0.329],
    ]),
  )
  head.add(ink, new T.CylinderGeometry(0.168, 0.167, 0.042, 32, 1, true, -1.18, 2.36), 0, 0.127)
  head.band(gold, 0.153, 0.178, 0.009)
  head.add(gold, new T.OctahedronGeometry(1).scale(0.016, 0.097, 0.011), 0, 0.107, 0.168)
  for (const s of [-1, 1]) head.oval(gold, s * 0.162, 0.116, 0.047, 0.014, 0.014, 0.014)
}

function charger(head: Carving, stone: number, accent: number) {
  // A swept neck widens at the base and curves back under the poll.
  const neck = turned([
    [0, -0.118],
    [0.253, -0.118],
    [0.255, -0.073],
    [0.229, 0.018],
    [0.196, 0.143],
    [0.153, 0.302],
    [0.14, 0.483],
    [0.138, 0.583],
    [0, 0.686],
  ])
  const points = neck.getAttribute("position")
  for (let i = 0; i < points.count; i++) {
    const y = points.getY(i)
    points.setZ(i, points.getZ(i) * 1.16 - 0.15 * Math.sin((y + 0.1) * 3.73))
  }
  neck.computeVertexNormals()
  head.add(stone, neck)
  head.add(
    gold,
    new T.TorusGeometry(0.25, 0.012, 8, 40).rotateX(Math.PI / 2).scale(1, 1, 1.16),
    0,
    -0.041,
    -0.032,
  )
  head.add(
    accent,
    carved(
      [
        [-0.192, 0.065],
        [-0.332, 0.117],
        [-0.271, 0.184],
        [-0.356, 0.192],
        [-0.302, 0.282],
        [-0.362, 0.281],
        [-0.299, 0.397],
        [-0.345, 0.39],
        [-0.29, 0.54],
        [-0.223, 0.663],
        [-0.118, 0.747],
        [-0.04, 0.757],
        [-0.132, 0.467],
      ],
      0.085,
      0.014,
    ).rotateY(-Math.PI / 2),
  )
  head.oval(stone, 0, 0.579, -0.026, 0.175, 0.189, 0.208)
  head.oval(stone, 0, 0.527, 0.147, 0.119, 0.133, 0.244, 0.59)
  head.oval(stone, 0, 0.396, 0.309, 0.115, 0.099, 0.102)
  head.add(
    gold,
    new T.TorusGeometry(0.104, 0.015, 8, 32).scale(1.06, 1, 1).rotateX(0.62),
    0,
    0.441,
    0.263,
  )
  for (const s of [-1, 1]) {
    head.oval(stone, s * 0.089, 0.753, -0.069, 0.042, 0.136, 0.048, -0.24)
    head.oval(ink, s * 0.138, 0.61, 0.105, 0.022, 0.023, 0.027)
    head.oval(ink, s * 0.066, 0.401, 0.389, 0.015, 0.018, 0.014)
    head.add(
      gold,
      new T.CylinderGeometry(0.01, 0.01, 0.26, 8).rotateX(-0.93),
      s * 0.122,
      0.514,
      0.153,
    )
    head.oval(gold, s * 0.168, 0.524, 0.021, 0.017, 0.035, 0.035)
  }
}

function mitre(head: Carving, stone: number) {
  head.add(
    stone,
    turned([
      [0, -0.05],
      [0.137, -0.05],
      [0.196, 0.02],
      [0.219, 0.092],
      [0.213, 0.151],
      [0.191, 0.216],
      [0.142, 0.295],
      [0.081, 0.377],
      [0.032, 0.466],
      [0, 0.477],
    ]),
  )
  head.band(gold, 0.018, 0.196, 0.011)
  const line = new T.CatmullRomCurve3([
    new T.Vector3(-0.152, 0.125, 0.155),
    new T.Vector3(-0.075, 0.215, 0.179),
    new T.Vector3(0.012, 0.313, 0.134),
    new T.Vector3(0.072, 0.368, 0.055),
    new T.Vector3(0.083, 0.372, 0),
    new T.Vector3(0.072, 0.368, -0.055),
    new T.Vector3(0.012, 0.313, -0.134),
    new T.Vector3(-0.075, 0.215, -0.179),
    new T.Vector3(-0.152, 0.125, -0.155),
  ])
  head.add(gold, new T.TubeGeometry(line, 40, 0.019, 8))
  head.oval(gold, 0, 0.478, 0, 0.054, 0.054, 0.054)
}

function royal(head: Carving, stone: number, king: boolean) {
  head.add(
    stone,
    turned([
      [0, -0.057],
      [0.138, -0.057],
      [0.16, 0.045],
      [0.213, 0.133],
      [0.24, 0.164],
      [0.235, 0.203],
      [0.202, 0.212],
      [0.19, 0.258],
      [0.148, 0.312],
      [0.084, 0.346],
      [0, 0.352],
    ]),
  )
  head.band(gold, 0.162, 0.234, 0.014)
  head.band(gold, 0.208, 0.218, 0.011)
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4
    if (king) {
      head.add(
        gold,
        new T.TorusGeometry(0.196, 0.013, 7, 22, Math.PI / 2)
          .rotateY(Math.PI / 2)
          .translate(0, 0.159, 0)
          .rotateY(a),
      )
    } else {
      head.add(
        gold,
        new T.OctahedronGeometry(1)
          .scale(0.087, 0.164, 0.029)
          .rotateX(0.28)
          .translate(0, 0.278, 0.242)
          .rotateY(a),
      )
      head.oval(gold, 0.286 * Math.sin(a), 0.429, 0.286 * Math.cos(a), 0.032, 0.032, 0.032)
    }
  }
  if (king) {
    head.add(
      gold,
      carved(
        [
          [-0.049, 0.335],
          [0.049, 0.335],
          [0.03, 0.462],
          [0.15, 0.438],
          [0.15, 0.538],
          [0.03, 0.516],
          [0.049, 0.632],
          [-0.049, 0.632],
          [-0.03, 0.516],
          [-0.15, 0.538],
          [-0.15, 0.438],
          [-0.03, 0.462],
        ],
        0.059,
        0.009,
      ),
    )
  } else {
    head.oval(stone, 0, 0.391, 0, 0.08, 0.096, 0.08)
    head.band(gold, 0.354, 0.076, 0.01)
  }
}

function tower(body: Carving, head: Carving, stone: number) {
  body.add(
    stone,
    turned([
      [0, 0.16],
      [0.287, 0.16],
      [0.278, 0.234],
      [0.218, 0.529],
      [0.261, 0.577],
      [0.26, 0.636],
      [0, 0.64],
    ]),
  )
  for (let i = 0; i < 6; i++) {
    body.add(
      ink,
      new RoundedBoxGeometry(0.034, 0.118, 0.019, 2, 0.009)
        .rotateX(-0.201)
        .translate(0, 0.411, 0.241)
        .rotateY((i * Math.PI) / 3),
    )
    head.add(
      gold,
      new RoundedBoxGeometry(0.139, 0.021, 0.102, 2, 0.009)
        .translate(0, 0.212, 0.252)
        .rotateY((i * Math.PI) / 3),
    )
    head.add(
      stone,
      new RoundedBoxGeometry(0.143, 0.142, 0.106, 2, 0.014)
        .translate(0, 0.143, 0.252)
        .rotateY((i * Math.PI) / 3),
    )
  }
  head.add(
    stone,
    turned([
      [0, -0.043],
      [0.257, -0.043],
      [0.313, 0.01],
      [0.314, 0.09],
      [0.19, 0.09],
      [0.19, 0.042],
      [0, 0.042],
    ]),
  )
  head.band(gold, -0.007, 0.301, 0.014)
  head.band(gold, 0.046, 0.187, 0.009)
}

function sculpt(type: PieceSymbol, white: boolean, material: T.Material) {
  const stone = white ? 0xd4c9b6 : 0x303643
  const body = new Carving(),
    head = new Carving()
  pedestal(body, type, stone)
  switch (type) {
    case "p":
      guard(head, stone)
      break
    case "n":
      charger(head, stone, white ? 0xb8996e : 0x171820)
      break
    case "r":
      tower(body, head, stone)
      break
    case "b":
      mitre(head, stone)
      break
    case "k":
    case "q":
      royal(head, stone, type === "k")
      break
  }
  const base = body.mesh(material)
  const joint = head.mesh(material)
  joint.position.y = height[type]
  base.add(joint)
  return base
}

export type Expression = "look" | "ready" | "check" | "fallen"

function reflections(renderer: T.WebGLRenderer) {
  const room = new RoomEnvironment()
  const generator = new T.PMREMGenerator(renderer)
  const map = generator.fromScene(room, 0.025, 0.1, 100, { size: 64 })
  room.dispose()
  generator.dispose()
  return map
}
export function createCharacters(renderer?: T.WebGLRenderer) {
  let environment: T.WebGLRenderTarget | undefined
  const material = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.345,
    metalness: 0.36,
    envMapIntensity: 0.295,
  })
  const templates = new Map<string, T.Mesh>()
  function make({ type, color }: TrackedPiece) {
    if (renderer && !environment) {
      environment = reflections(renderer)
      material.envMap = environment.texture
    }
    const key = type + color
    const source = templates.get(key) ?? sculpt(type, color === "w", material)
    templates.set(key, source)
    const mesh = source.clone()
    const head = mesh.children[0]
    if (!head) throw new Error("Missing court piece joint")
    let side = 0,
      yaw = 0,
      attention = 0,
      last = 0
    const pose = (time: number, mood: Expression, focus: T.Vector3 | null, reduce: boolean) => {
      if (!side) side = mesh.position.x < 0 ? 1 : -1
      const distance = focus ? mesh.position.distanceTo(focus) : Infinity
      const aim =
        focus && !reduce && distance < 3.5
          ? (focus.x - mesh.position.x) * 0.19 * (1 - distance / 3.5)
          : 0
      const ease = reduce ? 1 : 1 - Math.exp(-T.MathUtils.clamp(time - last, 16, 70) / 105)
      const target = reduce || mood === "look" ? 0 : 1
      yaw += (aim - yaw) * ease
      attention += (target - attention) * ease
      last = time
      const bow = mood === "fallen" ? 0.32 : mood === "check" ? 0.17 : -0.096
      switch (type) {
        case "p":
          head.rotation.set(-0.34 + 0.17 * attention, yaw + side * 0.125, 0, "YXZ")
          break
        case "n":
          head.rotation.set(0, side * 1.305 + yaw, -side * 0.11 * attention, "YXZ")
          break
        case "r":
          head.rotation.y = yaw * 0.25 + attention * 0.32
          break
        case "b":
          head.rotation.set(-0.04, yaw, -side * 0.104 * attention)
          break
        case "q":
          head.rotation.y = yaw + side * 0.31 * attention
          break
        case "k":
          head.rotation.set(-0.215 + attention * bow, yaw * 0.5, 0)
          break
      }
      return Math.abs(aim - yaw) > 0.009 || Math.abs(target - attention) > 0.009
    }
    return { mesh, pose }
  }
  return {
    make,
    dispose() {
      for (const template of templates.values())
        template.traverse((obj) => {
          if (obj instanceof T.Mesh) obj.geometry.dispose()
        })
      material.dispose()
      environment?.dispose()
    },
  }
}
