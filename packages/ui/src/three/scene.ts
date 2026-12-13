import { BOARD_HIGHLIGHTS, BOARD_THEMES, type BoardTheme } from "@chess/game"
import type { Square } from "chess.js"
import * as T from "three"
import type { BoardProps } from "../board/Board"
import { animateFigure, type Figure, flightTime, moveEvent } from "./animation"
import { createMoveArrow } from "./arrow"
import { boardCamera, center } from "./camera"
import { createCharacters } from "./characters"
import { createImpact } from "./impact"
import { sculptPieces } from "./pieces"
import { createRating } from "./rating"
import { createTable } from "./table"

function light(scene: T.Scene) {
  const sky = new T.HemisphereLight()
  const key = new T.DirectionalLight()
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 0.1, far: 20 })
  key.shadow.bias = -0.0003
  const rim = new T.DirectionalLight()
  rim.position.set(3, 2.6, -5)
  scene.add(sky, key, rim)
  return {
    setMedieval(enabled: boolean) {
      key.shadow.radius = enabled ? 2 : 3
      sky.color.set(enabled ? 0xf2f5fc : 0xfff7ef)
      sky.groundColor.set(enabled ? 0xc9af90 : 0xdfc7fc)
      sky.intensity = enabled ? 0.92 : 1.18
      key.color.set(enabled ? 0xffebcd : 0xfff1da)
      key.intensity = enabled ? 2.05 : 1.72
      if (enabled) key.position.set(-4.6, 9, 3)
      else key.position.set(-4.5, 8, 3)
      rim.color.set(enabled ? 0xcce2ff : 0xd8ddff)
      rim.intensity = enabled ? 2.05 : 1.9
    },
    dispose: () => key.shadow.dispose(),
  }
}

export function createScene(viewport: HTMLDivElement, grid: HTMLDivElement, fitOnRotate: boolean) {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.domElement.setAttribute("aria-hidden", "true")
  viewport.prepend(renderer.domElement)
  const scene = new T.Scene()
  const lighting = light(scene)
  const table = createTable(scene)
  const models = sculptPieces()
  const view = boardCamera(viewport, grid, fitOnRotate)
  const figures = new Map<string, Figure>()
  const motion = matchMedia("(prefers-reduced-motion: reduce)")
  const tile = new T.PlaneGeometry(0.992, 0.992)
  const highlights = Array.from({ length: 5 }, () => {
    const mesh = new T.Mesh(tile, new T.MeshBasicMaterial({ transparent: true, depthWrite: false }))
    mesh.rotation.x = -Math.PI / 2
    mesh.visible = false
    scene.add(mesh)
    return mesh
  })
  let props: BoardProps
  let hovered: Square | null = null
  let drag: Figure | undefined
  let medieval = false
  let departing: Figure | undefined
  const characters = createCharacters(renderer)
  const impact = createImpact(scene)
  const arrow = createMoveArrow(scene)
  const rating = createRating(scene, viewport)
  const focus = new T.Vector3()
  let frame = 0
  function invalidate() {
    if (props && !frame) frame = requestAnimationFrame(render)
  }
  function forget(f: Figure) {
    scene.remove(f.mesh, f.shadow)
  }
  function idle() {
    if (!medieval || motion.matches || document.hidden || !figures.size) return
    const all = Array.from(figures.values())
    const actor = all[Math.floor(Math.random() * all.length)]
    if (actor && !props.selected && !drag && !hovered) {
      actor.reaction = performance.now()
      invalidate()
    }
  }
  function render(time: number) {
    frame = 0
    const animate = medieval && !motion.matches
    let active = false
    const gaze = hovered ?? props.selected ?? props.lastMove?.[1]
    if (gaze) focus.copy(center(gaze, props.orientation))
    for (const f of figures.values()) {
      const selected = props.selected === f.piece.square
      const { active: moving, mood } = animateFigure(
        f,
        time,
        selected,
        f === drag,
        f.piece.square === props.check,
        medieval,
        motion.matches,
      )
      if (moving) active = true
      if (f.pose?.(time, mood, gaze ? focus : null, motion.matches)) active = true
    }
    if (departing) {
      const f = departing
      const t = Math.max(0, (time - f.since) / 380)
      if (t >= 1 || !animate) {
        forget(f)
        departing = undefined
      } else {
        active = true
        const sign = f.piece.color === "w" ? 1 : -1
        f.mesh.position.copy(f.end)
        f.mesh.position.y = -t * t * 0.32
        f.mesh.position.x += sign * t * 0.22
        f.mesh.rotation.z = -sign * t * 1.15
        f.mesh.scale.setScalar(1 - t * t * t)
        f.shadow.scale.setScalar((1 - t) ** 3)
        f.pose?.(time, "fallen", null, false)
      }
    }
    if (!animate) impact.stop()
    if (impact.draw(time)) active = true
    view.setPulse(press ? 0 : impact.pulse(time))
    if (active || drag) renderer.shadowMap.needsUpdate = true
    rating.draw(view.camera, figures.values())
    renderer.render(scene, view.camera)
    if (active) {
      renderer.shadowMap.needsUpdate = true
      invalidate()
    }
  }
  function mark(index: number, square: Square | null | undefined, color: string, opacity: number) {
    const patch = highlights[index]
    if (!patch) return
    patch.visible = !!square
    if (square) {
      patch.position.copy(center(square, props.orientation)).setY(0.001 + index * 0.001)
      patch.material.color.set(color)
      patch.material.opacity = opacity
      patch.renderOrder = -10 + index
    }
  }
  function hover(square: Square | null) {
    if (square === hovered) return
    hovered = square
    if (medieval && square && !drag && !motion.matches) {
      const f = Array.from(figures.values()).find((f) => f.piece.square === square)
      if (f && performance.now() - f.reaction > 430) f.reaction = performance.now()
    }
    mark(4, square, "#fff6ce", 0.24)
    invalidate()
  }
  function update(next: BoardProps, theme: BoardTheme, courtSet: boolean) {
    const first = !props
    const flipped = props && props.orientation !== next.orientation
    renderer.shadowMap.needsUpdate = true
    const changed = props?.pieces !== next.pieces || flipped
    const event = props && changed && !flipped ? moveEvent(props.pieces, next.pieces) : null
    if (first && courtSet) view.reset(false, true)
    if (first || medieval !== courtSet) lighting.setMedieval(courtSet)
    if (medieval !== courtSet || (flipped && courtSet)) {
      for (const f of figures.values()) forget(f)
      figures.clear()
    }
    medieval = courtSet
    props = next
    table.paint(theme, props.orientation, props.showCoordinates !== false, medieval)
    props.lastMove?.forEach((square, i) => {
      const isDark = (square.charCodeAt(0) + Number(square[1])) % 2 === 0
      mark(i, square, BOARD_THEMES[theme][isDark ? "darkLast" : "lightLast"], 0.84)
    })
    if (!props.lastMove) {
      mark(0, null, "", 0)
      mark(1, null, "", 0)
    }
    mark(2, props.selected, BOARD_HIGHLIGHTS.lightSelected, 0.88)
    mark(3, props.check, BOARD_HIGHLIGHTS.check, 0.85)
    if (flipped) hover(null)
    if (changed || !medieval) {
      if (departing) forget(departing)
      departing = undefined
      impact.stop()
    }
    const now = performance.now()
    const drop = event && event.piece.id === props.droppedId
    const landing = now + (event && !drop ? flightTime[event.piece.type] : 0)
    for (const [id, f] of figures) {
      if (props.pieces.some((p) => p.id === id && p.type === f.piece.type)) continue
      if (medieval && event?.captured?.id === id) {
        departing = f
        f.since = landing - 90
      } else forget(f)
      figures.delete(id)
    }
    let rated: Figure | undefined
    for (const piece of props.pieces) {
      const end = center(piece.square, props.orientation)
      const current = figures.get(piece.id)
      if (!current) {
        const character = medieval ? characters.make(piece) : null
        const mesh = character?.mesh ?? models.make(piece.type, piece.color === "w")
        const shadow = table.shade.clone()
        mesh.position.copy(end)
        mesh.traverse((part) => {
          part.userData.id = piece.id
        })
        scene.add(mesh, shadow)
        figures.set(piece.id, {
          mesh,
          shadow,
          pose: character?.pose,
          piece,
          start: end,
          end,
          since: now,
          duration: 0,
          reaction: first && medieval ? now + 100 + (end.x + 3.5) * 42 : -Infinity,
        })
      } else if (!current.end.equals(end)) {
        current.start = current.mesh.position.clone()
        current.end = end
        current.piece = piece
        current.since = now
        current.duration = flipped || piece.id === props.droppedId ? 0 : flightTime[piece.type]
        current.reaction = -Infinity
      }
      if (piece.square === props.mark?.square) rated = figures.get(piece.id)
    }
    arrow.update(props)
    rating.update(props.mark, props.orientation, rated, motion.matches)
    if (medieval && event && !motion.matches) {
      const point = center(event.piece.square, props.orientation)
      const big = !!(event.captured || event.promoted || props.check)
      impact.land(point, landing, big)
      for (const f of figures.values()) {
        const distance = f.end.distanceTo(point)
        if (distance <= (big ? 1.5 : 0) || f.piece.square === props.check)
          f.reaction = landing + Math.min(distance, 2) * 80
      }
    }
    if (first) render(now)
    else invalidate()
  }
  function size() {
    renderer.setSize(viewport.clientWidth, viewport.clientHeight, false)
    view.fit()
    invalidate()
  }
  const resize = new ResizeObserver(size)
  resize.observe(viewport)
  size()
  function action(name: "reset" | "top" | "in" | "out" | "left" | "right") {
    if (name === "left" || name === "right")
      view.rotate(((name === "left" ? 1 : -1) * viewport.clientWidth * Math.PI) / 30, 0)
    else if (name === "in" || name === "out") view.magnify(name === "in" ? 1.12 : 1 / 1.12)
    else view.reset(name === "top", medieval)
    hover(null)
    invalidate()
  }

  function hit(e: PointerEvent) {
    const { square, point, ray } = view.pick(e, props.orientation)
    if (
      square &&
      (props.targets?.includes(square) ||
        (point && point.distanceTo(center(square, props.orientation)) < 0.28))
    )
      return square
    const nearest = ray.intersectObjects(
      Array.from(figures.values(), (f) => f.mesh),
      true,
    )[0]
    return nearest ? (figures.get(nearest.object.userData.id)?.piece.square ?? square) : square
  }
  function movable(square: Square | null) {
    const f = Array.from(figures.values()).find((f) => f.piece.square === square)
    return f && props.canDrag?.(f.piece) ? f : undefined
  }
  let press: {
    id: number
    x: number
    y: number
    from: Square | null
    moved: boolean
    piece?: Figure
  } | null = null

  function down(e: PointerEvent) {
    if (!props || press || e.button !== 0) return
    const from = hit(e)
    press = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      from,
      moved: false,
      piece: e.shiftKey ? undefined : movable(from),
    }
    viewport.setPointerCapture(e.pointerId)
  }
  function move(e: PointerEvent) {
    if (!props) return
    if (!press) {
      if (e.buttons) return
      const square = hit(e)
      hover(square)
      viewport.style.cursor = movable(square)
        ? "grab"
        : square && props.targets?.includes(square)
          ? "pointer"
          : "move"
      return
    }
    if (press.id !== e.pointerId) return
    const dx = e.clientX - press.x,
      dy = e.clientY - press.y
    if (!press.moved) {
      if (Math.hypot(dx, dy) < 4) return
      press.moved = true
      viewport.style.cursor = "grabbing"
      drag = press.piece
      if (drag && props.selected !== drag.piece.square) props.onSquarePress?.(drag.piece.square)
    }
    if (drag) {
      const { point, square } = view.pick(e, props.orientation)
      if (point) drag.mesh.position.copy(point).setY(0.44)
      hover(square)
    } else {
      hover(null)
      view.rotate(dx, dy)
      press.x = e.clientX
      press.y = e.clientY
    }
    invalidate()
  }
  function end(e: PointerEvent) {
    if (press?.id !== e.pointerId) return
    const { from, moved } = press
    press = null
    const held = drag
    drag = undefined
    viewport.style.cursor = ""
    hover(null)
    invalidate()
    if (e.type !== "pointerup" || !from) return
    if (!moved) props.onSquarePress?.(from)
    else if (held) {
      const { square } = view.pick(e, props.orientation)
      if (square && square !== from) props.onPieceDrop?.(from, square)
    }
  }
  const idleTimer = window.setInterval(idle, 3800)
  const listeners = new AbortController()
  const options = { signal: listeners.signal }
  motion.addEventListener("change", invalidate, options)
  // A second finger takes over from a possible tap or drag.
  let distance = 0
  function separation(touches: TouchList) {
    const a = touches[0],
      b = touches[1]
    return a && b ? Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) : 0
  }
  viewport.addEventListener(
    "touchstart",
    (e) => {
      distance = separation(e.touches)
      if (distance && press) {
        viewport.releasePointerCapture(press.id)
        press = null
        drag = undefined
        hover(null)
        invalidate()
      }
    },
    options,
  )
  viewport.addEventListener(
    "touchmove",
    (e) => {
      const next = separation(e.touches)
      if (next && distance) {
        view.magnify(next / distance)
        invalidate()
      }
      distance = next
    },
    options,
  )
  viewport.addEventListener("pointerdown", down, options)
  viewport.addEventListener("pointermove", move, options)
  viewport.addEventListener("pointerleave", () => hover(null), options)
  viewport.addEventListener("pointerup", end, options)
  viewport.addEventListener("lostpointercapture", end, options)
  viewport.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault()
      e.stopPropagation()
      view.magnify(Math.exp(T.MathUtils.clamp(-e.deltaY * 0.0015, -0.2, 0.2)), e)
      hover(null)
      invalidate()
    },
    { ...options, passive: false },
  )

  return {
    update,
    action,
    dispose() {
      listeners.abort()
      resize.disconnect()
      cancelAnimationFrame(frame)
      clearInterval(idleTimer)
      characters.dispose()
      impact.dispose()
      arrow.dispose()
      rating.dispose()
      models.dispose()
      table.dispose()
      lighting.dispose()
      tile.dispose()
      for (const h of highlights) h.material.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      renderer.domElement.remove()
      grid.style.removeProperty("transform")
      viewport.style.removeProperty("cursor")
    },
  }
}
