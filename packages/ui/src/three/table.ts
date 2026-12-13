import { BOARD_THEMES, type BoardTheme } from "@chess/game"
import type { Color } from "chess.js"
import * as T from "three"
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js"

export function texture(width: number, height = width) {
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext("2d")
  if (!ctx) throw new Error("Cannot create a texture for the chessboard")
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return { map, ctx }
}

const edge = 8.68

function surface(
  ctx: CanvasRenderingContext2D,
  theme: BoardTheme,
  side: Color,
  coordinates: boolean,
) {
  const colors = BOARD_THEMES[theme]
  const size = ctx.canvas.width
  const unit = size / edge
  const border = (edge - 8) / 2
  ctx.setTransform(unit, 0, 0, unit, size / 2, size / 2)
  ctx.fillStyle = "#322224"
  ctx.fillRect(-edge / 2, -edge / 2, edge, edge)
  ctx.strokeStyle = "#d6aa67"
  for (const r of [4.025, 4.29]) {
    ctx.lineWidth = 0.016
    ctx.strokeRect(-r, -r, 2 * r, 2 * r)
  }
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < 8; j++) {
      ctx.fillStyle = (i + j) % 2 ? colors.dark : colors.light
      ctx.fillRect(i - 4, j - 4, 1.001, 1.001)
      ctx.strokeStyle = "#44222226"
      ctx.lineWidth = 0.009
      ctx.strokeRect(i - 4, j - 4, 1, 1)
    }
  }
  let seed = 27
  function random() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  // Grain runs along the veneer, with slight differences between adjacent strips.
  for (let j = -4; j < 4; j++) {
    for (let k = 0; k < 290; k++) {
      const x = random() * 10 - 6
      const y = j + random()
      const bend = Math.sin(y * 9 + x) * 0.06
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.bezierCurveTo(x + 1, y + bend, x + 1.4, y - bend, x + 2 + random() * 3, y + 0.02)
      ctx.strokeStyle = random() > 0.5 ? "#542f190b" : "#fff7b811"
      ctx.lineWidth = 0.002 + random() * 0.011
      ctx.stroke()
    }
  }
  for (const x of [-1, 1])
    for (const y of [-1, 1]) {
      ctx.save()
      ctx.translate(4.16 * x, 4.16 * y)
      ctx.rotate(Math.PI / 4)
      ctx.strokeStyle = "#debb7c"
      ctx.lineWidth = 0.018
      ctx.strokeRect(-0.076, -0.076, 0.152, 0.152)
      ctx.fillStyle = "#bb854b"
      ctx.fillRect(-0.038, -0.038, 0.076, 0.076)
      ctx.restore()
    }
  if (!coordinates) return
  ctx.fillStyle = "#f5dcb5"
  ctx.font = "bold 0.215px serif"
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  for (let i = 0; i < 8; i++) {
    const col = side === "w" ? i : 7 - i
    for (const sign of [-1, 1]) {
      const rim = sign * (4 + border / 2)
      ctx.fillText(String.fromCharCode(65 + col), i - 3.5, rim)
      ctx.fillText(String(8 - col), rim, i - 3.5)
    }
  }
}

export function createTable(scene: T.Scene) {
  const { map, ctx } = texture(1736)
  const board = new T.Mesh(
    new T.PlaneGeometry(edge, edge),
    new T.MeshStandardMaterial({ map, roughness: 0.82 }),
  )
  board.rotation.x = -Math.PI / 2
  board.receiveShadow = true
  scene.add(board)
  function slab(width: number, height: number, y: number, radius: number, color: number) {
    const layer = new T.Mesh(
      new RoundedBoxGeometry(width, height, width, 2, radius),
      new T.MeshPhongMaterial({ color, specular: 0x5c4543, shininess: 22 }),
    )
    layer.position.y = y
    scene.add(layer)
    return layer
  }
  const layers = [
    board,
    slab(8.81, 0.19, -0.098, 0.063, 0x442735),
    slab(8.79, 0.046, -0.194, 0.014, 0xd19a56),
    slab(8.88, 0.16, -0.29, 0.049, 0x241925),
  ]
  const shadow = texture(96)
  const fade = shadow.ctx.createRadialGradient(48, 48, 0, 48, 48, 48)
  fade.addColorStop(0, "#100817d9")
  fade.addColorStop(0.48, "#10081791")
  fade.addColorStop(0.72, "#1008172c")
  fade.addColorStop(1, "#10081700")
  shadow.ctx.fillStyle = fade
  shadow.ctx.fillRect(0, 0, 96, 96)
  const shade = new T.Mesh(
    new T.PlaneGeometry(1.18, 1.18),
    new T.MeshBasicMaterial({ map: shadow.map, transparent: true, depthWrite: false }),
  )
  shade.rotation.x = -Math.PI / 2
  let previous = ""
  return {
    shade,
    paint(theme: BoardTheme, side: Color, coordinates: boolean, medieval: boolean) {
      board.material.color.set(medieval ? 0xded8d0 : 0xffffff)
      const key = theme + side + coordinates
      if (previous === key) return
      previous = key
      surface(ctx, theme, side, coordinates)
      map.needsUpdate = true
    },
    dispose() {
      for (const layer of [...layers, shade]) {
        layer.geometry.dispose()
        layer.material.dispose()
      }
      map.dispose()
      shadow.map.dispose()
    },
  }
}
