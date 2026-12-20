import test from 'node:test'
import assert from 'node:assert/strict'
import { sunPosition } from './sun.js'
import { skyColors, daylight, twilight } from '../window/skyModel.js'

test('夏至正午（UTC），赤道、經度 0：太陽高度約 66.5°', () => {
  const { elevation } = sunPosition(new Date('2026-06-21T12:00:00Z'), 0, 0)
  assert.ok(Math.abs(elevation - 66.5) < 2.5, `got ${elevation}`)
})

test('春分日當天太陽直射點附近：高度接近 90°', () => {
  // 2026-03-20 約 14:46 UTC，直射點約在經度 -41.5°
  const { elevation } = sunPosition(new Date('2026-03-20T14:46:00Z'), 0, -41.5)
  assert.ok(elevation > 85, `got ${elevation}`)
})

test('北半球冬季午夜：太陽在地平線下', () => {
  const { elevation } = sunPosition(new Date('2026-01-01T00:00:00Z'), 40, 0)
  assert.ok(elevation < -30, `got ${elevation}`)
})

test('方位：北半球中緯度正午太陽在南方，早晨在東方', () => {
  // 台北（經度 121.5E）當地太陽正午約 04:00 UTC
  const noon = sunPosition(new Date('2026-04-01T04:05:00Z'), 25, 121.5)
  assert.ok(Math.abs(noon.azimuth - 180) < 15, `noon az ${noon.azimuth}`)
  const morning = sunPosition(new Date('2026-04-01T22:30:00Z'), 25, 121.5) // 當地 06:30
  assert.ok(morning.azimuth > 60 && morning.azimuth < 120, `morning az ${morning.azimuth}`)
  assert.ok(morning.elevation > -2 && morning.elevation < 15, `morning el ${morning.elevation}`)
})

test('天色：夜晚比白天暗，日落時地平線偏橘', () => {
  const night = skyColors(-30), day = skyColors(50), dusk = skyColors(0)
  assert.ok(night.top[2] < day.top[2])
  assert.ok(dusk.hor[0] > dusk.hor[2] + 60, '日落地平線應為暖色')
  assert.equal(daylight(-20), 0)
  assert.equal(daylight(20), 1)
  assert.ok(twilight(-1) > 0.9 && twilight(40) === 0)
})

import { findSunCrossing } from './sun.js'

test('findSunCrossing：台北 12 月傍晚太陽下降通過 +6° 約在當地 16:00–17:15', () => {
  const ms = findSunCrossing(new Date('2026-12-20T05:00:00Z'), 25.08, 121.23, 6, false)
  assert.ok(ms !== null)
  const p = sunPosition(new Date(ms), 25.08, 121.23)
  assert.ok(Math.abs(p.elevation - 6) < 0.6, `elev ${p.elevation}`)
  const utcH = new Date(ms).getUTCHours() + new Date(ms).getUTCMinutes() / 60
  const localSolar = (utcH + 121.23 / 15) % 24
  assert.ok(localSolar > 15.5 && localSolar < 17.5, `local solar ${localSolar}`)
})

test('findSunCrossing：極夜（北緯 80°，12 月）找不到日出', () => {
  assert.equal(findSunCrossing(new Date('2026-12-20T12:00:00Z'), 80, 0, 0, true), null)
})
