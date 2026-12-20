import test from 'node:test'
import assert from 'node:assert/strict'
import {
  haversineKm, interpolateGreatCircle, altitudeAt, createFlight, flightStateAt, CRUISE_ALT_M,
} from './flightMath.js'

const TPE = { lat: 25.0777, lng: 121.2328 }
const NRT = { lat: 35.7647, lng: 140.3864 }
const LAX = { lat: 33.9425, lng: -118.4081 }
const JFK = { lat: 40.6398, lng: -73.7789 }

test('Haversine: TPE-NRT 約 2,100 km', () => {
  const d = haversineKm(TPE, NRT)
  assert.ok(d > 2050 && d < 2250, `got ${d}`)
})

test('Haversine: JFK-LAX 約 3,974 km', () => {
  const d = haversineKm(JFK, LAX)
  assert.ok(Math.abs(d - 3974) < 30, `got ${d}`)
})

test('slerp 端點與中點', () => {
  const s = interpolateGreatCircle(TPE, NRT, 0)
  const e = interpolateGreatCircle(TPE, NRT, 1)
  assert.ok(haversineKm(s, TPE) < 0.01)
  assert.ok(haversineKm(e, NRT) < 0.01)
  const m = interpolateGreatCircle(TPE, NRT, 0.5)
  assert.ok(Math.abs(haversineKm(TPE, m) - haversineKm(m, NRT)) < 1)
})

test('跨換日線：TPE -> LAX 經度不會跳回', () => {
  let prev = TPE.lng
  for (let t = 0.01; t <= 1; t += 0.01) {
    const p = interpolateGreatCircle(TPE, LAX, t)
    // 允許從 +180 跨到 -180，其餘不得有大跳躍
    const jump = Math.abs(p.lng - prev)
    assert.ok(jump < 20 || Math.abs(jump - 360) < 20, `jump ${jump} at t=${t}`)
    prev = p.lng
  }
})

test('高度曲線：起點終點為 0，中段為巡航', () => {
  assert.equal(altitudeAt(0, 10), 0)
  assert.equal(altitudeAt(1, 10), 0)
  assert.equal(altitudeAt(0.5, 10), CRUISE_ALT_M)
})

test('短程航班不會超過巡航高度', () => {
  for (let t = 0; t <= 1; t += 0.05) assert.ok(altitudeAt(t, 0.7) <= CRUISE_ALT_M)
})

test('flightStateAt：結束時抵達終點', () => {
  const f = createFlight(TPE, NRT, 60)
  const s = flightStateAt(f, f.realHours * 3600 + 5)
  assert.ok(s.done)
  assert.ok(haversineKm(s, NRT) < 0.01)
  assert.equal(s.remainingKm, 0)
})

test('flightStateAt：倍速不影響進度（以真實秒數計）', () => {
  const f60 = createFlight(TPE, NRT, 60)
  const f300 = createFlight(TPE, NRT, 300)
  const half = f60.realHours * 3600 / 2
  assert.ok(Math.abs(flightStateAt(f60, half).t - 0.5) < 1e-9)
  assert.ok(Math.abs(flightStateAt(f300, half).t - 0.5) < 1e-9)
})
