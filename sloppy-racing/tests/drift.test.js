import { test } from 'node:test'
import assert from 'node:assert/strict'
import { tireTrails, plume } from '../src/drift.js'
import { race } from '../src/race.js'

const options = { track: 0, car: 1, box: 0, weather: 0 }

test('both skid marks follow the rotated rear axle even across a long frame', () => {
  const r = race(options)
  const p = r.player
  const sample = tireTrails(r)
  p.v = 40
  assert.deepEqual(sample(2), [[], []])
  p.drift = 1
  p.yaw = 0.5
  sample(2)
  r.elapsed = 0.1
  p.s += 3.5
  const [left, right] = sample(2)
  assert.equal(left.length, right.length)
  assert(left.length > 2)
  for (const [i, a] of left.entries()) {
    const b = right[i]
    assert(a.x < b.x && a.s > b.s)
    assert(Math.abs((a.x + b.x) / 2 - (p.x - Math.sin(p.yaw) * p.c.base / 2)) < 1e-6)
    if (i) assert(a.s - left[i - 1].s < 0.5)
  }
  const paused = structuredClone([left, right])
  assert.deepEqual(sample(2), paused)
  assert(plume(left[0], r.elapsed, 2).opacity > 0)
  p.drift = 0
  r.elapsed += 1
  assert.deepEqual(sample(2), [[], []])
})

test('spray stays off dry roads and out of tunnels, and a slide leaves stronger trails', () => {
  const r = race({ ...options, weather: 2 })
  const sample = tireTrails(r)
  const p = r.player
  p.v = 32
  p.s = 1700
  assert.deepEqual(sample(2), [[], []])
  p.s = 1900
  const spray = sample(2)[0][0]
  assert.equal(spray.mark, 0)
  p.drift = 1
  p.s += 2
  r.elapsed += 2 / p.v
  const slide = sample(2)[0].at(-1)
  assert(slide.mark > 0 && slide.density > spray.density)
  p.s -= 1
  assert.equal(sample(2)[0].length, 1, 'a collision must break the old strip')
})
