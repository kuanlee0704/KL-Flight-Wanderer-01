// 窗外場景：以 Canvas 2D 分層繪製。
// 由遠到近：天空 → 星空 → 太陽與曙暮光 → 地面（含城市燈火）→ 雲層 → 穿雲霧 → 機翼。
import { skyColors, daylight, twilight, mixRgb, css, clamp, lerp } from './skyModel.js'

function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const mod = (v, m) => ((v % m) + m) % m

/** 預先畫好幾種柔軟的積雲圖樣（灰階，之後再依天色染色） */
function makePuffSprites() {
  const r = mulberry32(7)
  return Array.from({ length: 4 }, () => {
    const c = document.createElement('canvas')
    c.width = 260
    c.height = 120
    const x = c.getContext('2d')
    for (let i = 0; i < 14; i++) {
      const cx = 40 + r() * 180, cy = 62 + (r() - 0.5) * 34, rr = 24 + r() * 30
      const g = x.createRadialGradient(cx, cy - rr * 0.25, rr * 0.1, cx, cy, rr)
      g.addColorStop(0, 'rgba(255,255,255,0.95)')
      g.addColorStop(0.65, 'rgba(236,240,248,0.55)')
      g.addColorStop(1, 'rgba(220,226,238,0)')
      x.fillStyle = g
      x.beginPath()
      x.arc(cx, cy, rr, 0, Math.PI * 2)
      x.fill()
    }
    // 雲底偏灰
    x.globalCompositeOperation = 'source-atop'
    const shade = x.createLinearGradient(0, 40, 0, 110)
    shade.addColorStop(0, 'rgba(120,130,150,0)')
    shade.addColorStop(1, 'rgba(110,120,145,0.5)')
    x.fillStyle = shade
    x.fillRect(0, 0, 260, 120)
    return c
  })
}

export function createScene() {
  const r = mulberry32(2026)
  return {
    stars: Array.from({ length: 150 }, () => ({ x: r(), y: r() * 0.62, s: 0.4 + r() * 1.3, p: r() * 6.28 })),
    blotches: Array.from({ length: 80 }, () => ({ x: r(), yy: r(), sz: 0.5 + r() * 1.4, tone: (r() - 0.5) * 0.34 })),
    lights: Array.from({ length: 220 }, () => ({ x: r(), yy: Math.pow(r(), 0.8), a: r() })),
    puffs: Array.from({ length: 46 }, () => ({ x: r(), yy: Math.pow(r(), 0.85), sz: 0.6 + r() * 0.9, v: Math.floor(r() * 4), thr: r() })),
    sprites: makePuffSprites(),
    layer: document.createElement('canvas'),
    scroll: 0,
    ground: { r: 40, g: 80, b: 130, city: 0 },
  }
}

/** 雲量（0~1）：隨經緯度緩慢變化，這樣飛過不同區域雲況會不同 */
export function cloudCoverage(lat, lng) {
  const v = 0.5 + 0.28 * Math.sin(lat * 0.21 + 1.3) * Math.cos(lng * 0.13) + 0.22 * Math.sin(lng * 0.37 + lat * 0.11)
  return clamp(v)
}

/**
 * f = { e, sunAz, viewAz, side(-1 左窗 | 1 右窗), altFrac, scrollDelta, coverage, ground, t }
 */
export function renderFrame(ctx, w, h, sc, f) {
  const { e } = f
  const L = daylight(e)
  const tw = twilight(e)
  const sky = skyColors(e)
  const horizonY = h * 0.4
  const sag = 3 + f.altFrac * 12
  const ppd = h / 80 // 每度對應的像素
  sc.scroll += f.scrollDelta
  sc.ground.r = lerp(sc.ground.r, f.ground.r, 0.08)
  sc.ground.g = lerp(sc.ground.g, f.ground.g, 0.08)
  sc.ground.b = lerp(sc.ground.b, f.ground.b, 0.08)
  sc.ground.city = lerp(sc.ground.city, f.ground.city, 0.08)

  // ── 天空 ──
  const g = ctx.createLinearGradient(0, 0, 0, horizonY + 10)
  g.addColorStop(0, css(sky.top))
  g.addColorStop(1, css(sky.hor))
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)

  // ── 星空 ──
  const starA = clamp((-3 - e) / 9)
  if (starA > 0) {
    for (const s of sc.stars) {
      const tw2 = 0.65 + 0.35 * Math.sin(f.t * 1.5 + s.p)
      ctx.fillStyle = `rgba(255,255,255,${starA * tw2 * 0.9})`
      ctx.fillRect(s.x * w, (s.y / 0.62) * horizonY * 0.95, s.s, s.s)
    }
  }

  // ── 太陽與曙暮光 ──
  const dAz = ((f.sunAz - f.viewAz + 540) % 360) - 180
  const sunX = w / 2 + (dAz / 70) * w
  const sunY = horizonY - e * ppd
  if (tw > 0.02) {
    const fall = clamp(1 - Math.abs(dAz) / 120)
    const gx = clamp(sunX, -w * 0.2, w * 1.2)
    const glow = ctx.createRadialGradient(gx, horizonY, 0, gx, horizonY, w * 0.95)
    glow.addColorStop(0, `rgba(255,150,70,${0.62 * tw * (0.35 + 0.65 * fall)})`)
    glow.addColorStop(0.45, `rgba(255,110,90,${0.22 * tw * fall})`)
    glow.addColorStop(1, 'rgba(255,110,90,0)')
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, w, horizonY + 20)
    ctx.restore()
  }
  if (e > -4 && Math.abs(dAz) < 75) {
    const vis = clamp((e + 4) / 5)
    const warm = clamp(1 - e / 25)
    const R = 150 + 100 * warm
    const sg = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, R)
    sg.addColorStop(0, `rgba(255,${240 - 70 * warm},${200 - 110 * warm},${0.75 * vis})`)
    sg.addColorStop(1, 'rgba(255,200,140,0)')
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.fillStyle = sg
    ctx.beginPath()
    ctx.arc(sunX, sunY, R, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
    ctx.fillStyle = `rgba(255,${250 - 40 * warm},${225 - 90 * warm},${vis})`
    ctx.beginPath()
    ctx.arc(sunX, sunY, 13, 0, Math.PI * 2)
    ctx.fill()
  }

  // ── 地面 ──
  const gr = sc.ground
  const dayCol = [gr.r, gr.g, gr.b]
  const lit = 0.1 + 0.9 * L
  const warmTint = [1 + 0.35 * tw, 1 + 0.05 * tw, 1 - 0.25 * tw]
  const gcol = [dayCol[0] * lit * warmTint[0], dayCol[1] * lit * warmTint[1], dayCol[2] * lit * warmTint[2]]
  const haze = mixRgb(sky.hor, gcol, 0.35)
  const groundTop = horizonY - sag
  ctx.beginPath()
  ctx.moveTo(0, horizonY + 2)
  ctx.quadraticCurveTo(w / 2, groundTop - sag, w, horizonY + 2)
  ctx.lineTo(w, h)
  ctx.lineTo(0, h)
  ctx.closePath()
  const gg = ctx.createLinearGradient(0, horizonY, 0, h)
  gg.addColorStop(0, css(haze))
  gg.addColorStop(0.35, css(mixRgb(haze, gcol, 0.7)))
  gg.addColorStop(1, css(gcol.map((v) => v * 0.8)))
  ctx.fillStyle = gg
  ctx.fill()
  ctx.save()
  ctx.clip()

  const span = w * 1.5
  const spanY = h - horizonY
  const lowBoost = 1 + (1 - f.altFrac) * 1.6 // 低空時地面細節更大更快
  for (const b of sc.blotches) {
    const depth = Math.pow(b.yy, 1.5)
    const y = horizonY + depth * spanY
    const k = 0.15 + depth
    const x = mod(b.x * span + f.side * sc.scroll * 0.55 * k * lowBoost, span) - w * 0.25
    const sz = (22 + b.sz * 60) * k * lowBoost
    const tone = b.tone
    ctx.fillStyle = tone > 0
      ? `rgba(255,255,255,${tone * 0.28 * L})`
      : `rgba(0,0,0,${-tone * 0.35})`
    ctx.beginPath()
    ctx.ellipse(x, y, sz * 1.8, sz * 0.45, 0, 0, Math.PI * 2)
    ctx.fill()
  }

  // 夜間城市燈火
  const nightA = clamp((-1 - e) / 8)
  if (nightA > 0 && sc.ground.city > 0.04) {
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    for (const l of sc.lights) {
      if (l.a > sc.ground.city * 1.15) continue
      const depth = Math.pow(l.yy, 1.4)
      const y = horizonY + depth * spanY
      const k = 0.15 + depth
      const x = mod(l.x * span + f.side * sc.scroll * 0.55 * k * lowBoost, span) - w * 0.25
      const s = (1 + 2.4 * k) * (0.7 + 0.6 * l.a)
      ctx.fillStyle = `rgba(255,${190 + 40 * l.a},${110 + 60 * l.a},${nightA * (0.45 + 0.5 * (1 - l.a))})`
      ctx.beginPath()
      ctx.arc(x, y, s, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
  }
  ctx.restore()

  // 地平線薄霧
  const hz = ctx.createLinearGradient(0, horizonY - 26, 0, horizonY + 40)
  hz.addColorStop(0, css(sky.hor, 0))
  hz.addColorStop(0.5, css(sky.hor, 0.5))
  hz.addColorStop(1, css(sky.hor, 0))
  ctx.fillStyle = hz
  ctx.fillRect(0, horizonY - 26, w, 66)

  // ── 雲層 ──
  const cloudAlpha = clamp((f.altM - 1800) / 3500) * clamp(f.coverage * 1.5)
  const cloudTint = mixRgb([255, 255, 255], [255, 178, 130], tw * 0.75).map((v) => v * (0.1 + 0.9 * L))
  if (cloudAlpha > 0.02) {
    const lc = sc.layer
    if (lc.width !== ctx.canvas.width || lc.height !== ctx.canvas.height) {
      lc.width = ctx.canvas.width
      lc.height = ctx.canvas.height
    }
    const lx = lc.getContext('2d')
    lx.setTransform(ctx.getTransform())
    lx.globalCompositeOperation = 'source-over'
    lx.clearRect(0, 0, w, h)
    const ordered = [...sc.puffs].sort((a, b) => a.yy - b.yy) // 遠的先畫
    for (const p of ordered) {
      if (p.thr > f.coverage) continue
      const depth = Math.pow(p.yy, 1.15)
      const y = horizonY + 6 + depth * spanY * 1.02
      const k = 0.16 + depth * 1.5
      const x = mod(p.x * span + f.side * sc.scroll * 1.0 * k, span) - w * 0.25
      const sw = 260 * p.sz * k * 0.9
      const sh = 120 * p.sz * k * 0.9
      lx.globalAlpha = clamp(0.35 + depth * 0.65)
      lx.drawImage(sc.sprites[p.v], x - sw / 2, y - sh / 2, sw, sh)
    }
    lx.globalAlpha = 1
    lx.globalCompositeOperation = 'source-atop'
    lx.fillStyle = css(cloudTint, 0.78)
    lx.fillRect(0, 0, w, h)
    ctx.save()
    ctx.globalAlpha = cloudAlpha
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.drawImage(lc, 0, 0)
    ctx.restore()
  }

  // ── 穿過雲層時的一片白霧 ──
  const band = Math.sin(Math.PI * clamp((f.altM - 700) / 3800))
  const fog = clamp(band) * clamp((f.coverage - 0.3) * 2.2) * 0.88
  if (fog > 0.02) {
    ctx.fillStyle = css(cloudTint.map((v) => v * 0.97), fog)
    ctx.fillRect(0, 0, w, h)
  }

  // ── 機翼 ──
  drawWing(ctx, w, h, f, L, tw)
}

function drawWing(ctx, w, h, f, L, tw) {
  ctx.save()
  if (f.side === -1) { // 左窗：鏡像處理，讓機翼永遠朝窗外延伸
    ctx.translate(w, 0)
    ctx.scale(-1, 1)
  }
  const b = 0.16 + 0.84 * L
  const base = [150 * b + 70 * tw * L, 160 * b + 30 * tw * L, 176 * b]
  const wg = ctx.createLinearGradient(0, h * 0.7, 0, h)
  wg.addColorStop(0, css(base.map((v) => Math.min(255, v * 1.18))))
  wg.addColorStop(1, css(base.map((v) => v * 0.55)))
  ctx.fillStyle = wg
  ctx.beginPath()
  ctx.moveTo(-w * 0.05, h * 1.02)
  ctx.lineTo(-w * 0.05, h * 0.86)
  ctx.lineTo(w * 0.5, h * 0.77)
  ctx.lineTo(w * 1.04, h * 0.7)
  ctx.lineTo(w * 1.04, h * 0.74)
  ctx.lineTo(w * 0.62, h * 0.85)
  ctx.lineTo(w * 0.3, h * 1.02)
  ctx.closePath()
  ctx.fill()
  // 前緣亮邊
  ctx.strokeStyle = css(base.map((v) => Math.min(255, v * 1.5)), 0.55)
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(-w * 0.05, h * 0.86)
  ctx.lineTo(w * 0.5, h * 0.77)
  ctx.lineTo(w * 1.04, h * 0.7)
  ctx.stroke()

  // 翼尖航行燈（左紅、右綠）＋閃爍的白色頻閃燈
  const tipX = w * 0.97, tipY = h * 0.715
  const col = f.side === -1 ? [255, 40, 40] : [60, 255, 110]
  const nav = 0.55 + 0.1 * Math.sin(f.t * 2)
  const strobePhase = f.t % 1.6
  const strobe = strobePhase < 0.08 || (strobePhase > 0.2 && strobePhase < 0.28) ? 1 : 0
  const darkness = 1 - 0.6 * L
  ctx.globalCompositeOperation = 'lighter'
  for (const [c, a, R] of [[col, nav * darkness, 26], [[255, 255, 255], strobe * (0.25 + 0.75 * darkness), 60]]) {
    if (a <= 0.01) continue
    const lg = ctx.createRadialGradient(tipX, tipY, 0, tipX, tipY, R)
    lg.addColorStop(0, css(c, a))
    lg.addColorStop(1, css(c, 0))
    ctx.fillStyle = lg
    ctx.beginPath()
    ctx.arc(tipX, tipY, R, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}
