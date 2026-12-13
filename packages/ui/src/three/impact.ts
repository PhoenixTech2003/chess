import * as T from "three"

// A brief reflection in the brass inlay follows the landing.
export function createImpact(scene: T.Scene) {
  const glow = new T.PointLight(0xffc878, 0, 2.6)
  const ring = new T.Mesh(
    new T.RingGeometry(0.976, 1, 72),
    new T.MeshBasicMaterial({ color: 0xf4ca82, transparent: true, depthWrite: false }),
  )
  ring.rotation.x = -Math.PI / 2
  scene.add(ring, glow)
  let start = -Infinity
  let strong = false
  const accentDuration = 490
  return {
    land(point: T.Vector3, when: number, accent: boolean) {
      start = when
      strong = accent
      ring.position.copy(point).setY(0.016)
      glow.position.copy(point).setY(0.82)
    },
    stop() {
      start = -Infinity
    },
    pulse(time: number) {
      const t = (time - start) / accentDuration
      return strong && t > 0 && t < 1 ? 0.014 * Math.sin(Math.PI * t) ** 2 : 0
    },
    draw(time: number) {
      const t = (time - start) / (strong ? accentDuration : 320)
      ring.visible = t >= 0 && t < 1
      glow.intensity = ring.visible ? (strong ? 0.86 : 0.36) * (1 - t) ** 2 : 0
      if (!ring.visible) return t < 0
      ring.scale.setScalar(0.34 + (strong ? 0.96 : 0.41) * t)
      ring.material.opacity = 0.82 * (1 - t) ** 2
      return true
    },
    dispose() {
      ring.geometry.dispose()
      ring.material.dispose()
    },
  }
}
