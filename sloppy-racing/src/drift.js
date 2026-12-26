import * as T from 'three'
import { random, rubberMap, smokeMap } from './art.js'
import { clamp, mix } from './cars.js'
import { mesh } from './mesh.js'
import { wheelOffset } from './wheel.js'

// The chase camera only sees the last few metres behind the rear axle.
const spacing = 0.35,
  capacity = 18,
  lifetime = 0.8

export function tireTrails(r, flat = false) {
  const p = r.player,
    rng = random(317),
    trails = [[], []]
  // Extend the strip under the enlarged, forward-facing sprite in Canvas 2D.
  const rear = flat ? -spacing : p.c.base / 2
  const offset = wheelOffset(p.c) * (flat ? 1.2 : 1)
  let previous
  return (level) => {
    const time = r.elapsed
    const skid = clamp((p.drift - 0.1) / 0.9) * clamp((p.v - 3) / 12)
    const tunnel = r.track.get(p.s).tunnel
    const wet = r.opts.weather === 2 && !tunnel
    const spray = wet && level > 0 && p.v > 7
    if (!skid && !spray) {
      previous = null
      const last = trails[0].at(-1)
      if (last && time - last.born >= lifetime) trails[0].length = trails[1].length = 0
      return trails
    }

    // Interpolate poses at fixed distances so even a slow frame leaves continuous tracks.
    const index = Math.floor(p.s / spacing)
    const pose = { s: p.s, x: p.x, yaw: flat ? 0 : p.yaw, time, skid, index }
    const distance = previous ? p.s - previous.s : 0
    // Break the strip on a new slide, a backwards collision or a recovery teleport.
    if (!previous || distance < 0 || Math.abs(p.x - previous.x) > 1 + distance * 0.6) {
      trails[0].length = trails[1].length = 0
      previous = null
    }
    const from = previous ?? pose
    const start = previous ? Math.max(from.index + 1, index - capacity + 1) : index
    for (let j = start; j <= index; j++) {
      const s = previous ? j * spacing : pose.s
      const f = previous ? (s - from.s) / distance : 1
      const yaw = mix(from.yaw, pose.yaw, f)
      const sn = Math.sin(yaw),
        cs = Math.cos(yaw)
      const strength = mix(from.skid, skid, f)
      for (let i = 0; i < 2; i++) {
        const side = i ? 1 : -1
        const trail = trails[i]
        if (trail.length === capacity) trail.shift()
        trail.push({
          s: s - rear * cs - side * offset * sn,
          x: mix(from.x, p.x, f) - rear * sn + side * offset * cs,
          born: mix(from.time, time, f),
          mark: Math.sqrt(strength) * (wet ? 0.46 : 0.96),
          density: (spray ? 0.12 : 0) + strength * (wet ? 0.28 : 0.42),
          wet,
          tint: tunnel ? 0xb8afa7 : wet ? 0xbddeff : r.opts.weather === 1 ? 0xffebde : 0xffffff,
          speed: p.v,
          spread: side * (0.25 + rng() * 0.14) - p.slip * 0.2,
          angle: rng() * 6.28,
          scale: 0.84 + rng() * 0.32,
          alternate: j % 2,
        })
      }
    }
    previous = pose
    return trails
  }
}

// Evaluate from the emission pose and race clock. Redrawing a paused frame is inert.
export function plume(point, time, level) {
  if (!point.density || (!level && point.alternate)) return
  const age = time - point.born
  const travel = age * point.speed
  const fade = clamp(travel / 0.45) * clamp(1 - age / lifetime) * clamp((4.6 - travel) / 2.45)
  if (!fade) return
  const size = (0.62 + travel * 0.45 + age * 0.8) * point.scale
  return {
    x: point.x + point.spread * travel,
    y: size * (point.wet ? 0.25 : 0.36),
    width: size,
    height: size * (point.wet ? 0.55 : 0.8),
    rotation: point.wet ? (point.angle - 3) * 0.08 : point.angle + age * (point.angle - 3),
    opacity: point.density * fade * (level ? 1 : 1.65),
  }
}

export function driftEffects(scene, r) {
  const sample = tireTrails(r)
  const smoke = smokeMap()
  const rubber = new T.MeshBasicMaterial({
    map: rubberMap(),
    transparent: true,
    depthWrite: false,
    vertexColors: true,
    side: T.DoubleSide,
    forceSinglePass: true,
  })
  const wheels = [0, 1].map(() => {
    const strip = new T.PlaneGeometry(1, 1, 1, capacity - 1)
    strip.setAttribute('color', new T.BufferAttribute(new Float32Array(capacity * 8).fill(1), 4))
    const marks = mesh(scene, strip, rubber)
    marks.frustumCulled = false
    marks.renderOrder = -1
    const clouds = Array.from({ length: capacity }, () => {
      const sprite = new T.Sprite(new T.SpriteMaterial({ map: smoke, depthWrite: false }))
      scene.add(sprite)
      return sprite
    })
    return { strip, clouds }
  })
  return (level) => {
    const trails = sample(level)
    for (const [i, trail] of trails.entries()) {
      const { strip, clouds } = wheels[i]
      const { position, uv, color } = strip.attributes
      strip.setDrawRange(0, Math.max(0, trail.length - 1) * 6)
      for (let j = 0; j < capacity; j++) {
        const sprite = clouds[j]
        const point = trail[j]
        sprite.visible = false
        if (!point) continue
        const { s, x } = point
        const mark = point.mark * clamp((lifetime - (r.elapsed - point.born)) / 0.3)
        for (let edge = 0; edge < 2; edge++) {
          const k = j * 2 + edge
          position.setXYZ(k, ...r.track.point(s, x + (edge ? 0.14 : -0.14), 0.024))
          uv.setY(k, s)
          color.setW(k, mark)
        }
        const puff = plume(point, r.elapsed, level)
        if (!puff) continue
        sprite.visible = true
        sprite.position.set(...r.track.point(s, puff.x, puff.y))
        sprite.scale.set(puff.width, puff.height, 1)
        sprite.material.color.set(point.tint)
        sprite.material.rotation = puff.rotation
        sprite.material.opacity = puff.opacity
      }
      if (trail.length) position.needsUpdate = uv.needsUpdate = color.needsUpdate = true
    }
  }
}
