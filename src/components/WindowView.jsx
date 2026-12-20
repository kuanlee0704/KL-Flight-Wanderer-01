import { useCallback, useEffect, useRef, useState } from 'react'
import { createScene, renderFrame, cloudCoverage } from '../window/scene.js'
import { loadGroundSampler, sampleGround } from '../window/groundSampler.js'
import { sunPosition } from '../utils/sun.js'
import { CRUISE_ALT_M } from '../utils/flightMath.js'

/**
 * 靠窗視角：舷窗外框 + Canvas 窗外景色 + 可上下拉動的遮陽板。
 * side：'A' = 左窗（看向機身左側），'F' = 右窗。
 */
export default function WindowView({ hud, side, scale }) {
  const boxRef = useRef(null)
  const canvasRef = useRef(null)
  const hudRef = useRef(hud)
  const scaleRef = useRef(scale)
  hudRef.current = hud
  scaleRef.current = scale
  const [shade, setShade] = useState(0) // 0 = 全開，1 = 全關
  const dragging = useRef(false)

  useEffect(() => {
    const box = boxRef.current
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    const scene = createScene()
    const sideSign = side === 'A' ? -1 : 1
    let sampler = null
    let w = 0, h = 0, raf = 0, last = performance.now(), lastSample = 0, t = 0
    loadGroundSampler().then((s) => { sampler = s }).catch(() => {})

    const resize = () => {
      const r = box.getBoundingClientRect()
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      w = r.width
      h = r.height
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    const ro = new ResizeObserver(resize)
    ro.observe(box)
    resize()

    const loop = (now) => {
      raf = requestAnimationFrame(loop)
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      t += dt
      const s = hudRef.current
      if (!s || !w) return

      const sun = sunPosition(new Date(s.simTime), s.lat, s.lng)
      if (sampler && now - lastSample > 400) {
        lastSample = now
        scene.targetGround = sampleGround(sampler, s.lat, s.lng)
      }
      const altFrac = Math.min(1, s.altitudeM / CRUISE_ALT_M)
      // 視覺速度：和地速成正比、低空更快；倍率越高越快，但不是等比例（否則 300× 會變成一團模糊）
      const px = (40 + 28 * Math.log10(scaleRef.current)) * (s.speedKmh / 850) * (1 + (1 - altFrac) * 1.5)

      renderFrame(ctx, w, h, scene, {
        e: sun.elevation,
        sunAz: sun.azimuth,
        viewAz: (s.heading + sideSign * 90 + 360) % 360,
        side: sideSign,
        altFrac,
        altM: s.altitudeM,
        scrollDelta: px * dt,
        coverage: cloudCoverage(s.lat, s.lng),
        ground: scene.targetGround || scene.ground,
        t,
      })
    }
    raf = requestAnimationFrame(loop)
    return () => { cancelAnimationFrame(raf); ro.disconnect() }
  }, [side])

  // ── 遮陽板拖曳 ──
  const setFromPointer = useCallback((clientY) => {
    const r = boxRef.current.getBoundingClientRect()
    setShade(Math.min(1, Math.max(0, (clientY - r.top) / r.height)))
  }, [])
  const onDown = (e) => {
    dragging.current = true
    e.currentTarget.setPointerCapture(e.pointerId)
    setFromPointer(e.clientY)
  }
  const onMove = (e) => { if (dragging.current) setFromPointer(e.clientY) }
  const onUp = () => { dragging.current = false }
  const toggle = () => setShade((v) => (v > 0.5 ? 0 : 1))

  return (
    <div className="cabin">
      <div className="window-bezel">
        <div className="window-glass" ref={boxRef}>
          <canvas ref={canvasRef} className="window-canvas" />
          <div className="glass-sheen" />
          <div className="shade" style={{ height: `${shade * 100}%` }}>
            <div
              className="shade-handle"
              onPointerDown={onDown}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={onUp}
              onDoubleClick={toggle}
              title="上下拖曳遮陽板（雙擊可快速開關）"
            >
              <i />
            </div>
          </div>
        </div>
      </div>
      <p className="window-tip">拖曳窗框頂端的把手拉下遮陽板 · 雙擊快速開關</p>
    </div>
  )
}
