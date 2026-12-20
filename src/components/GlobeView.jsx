import { forwardRef, memo, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import Globe from 'react-globe.gl'
import { haversineKm, interpolateGreatCircle } from '../utils/flightMath.js'
import { airportLabel } from '../utils/format.js'

const BASE = import.meta.env.BASE_URL
const ROUTE_SAMPLES = 128

/**
 * 航線在球面上的視覺高度（地球半徑的比例）。
 * 航線與飛機共用同一個函式，飛機才會剛好貼在線上。數值是美術上的誇大，不是真實高度。
 */
export function routeAltitude(t, distanceKm) {
  const peak = 0.03 + 0.14 * Math.min(1, distanceKm / 12000)
  return 0.004 + peak * Math.sin(Math.PI * t)
}


/** 小飛機模型：平放在 XZ 平面、機頭朝 +Z 的剪影，外加一圈柔光，遠看也找得到。 */
function makePlaneObject() {
  const tri = (a, b, c) => [...a, ...b, ...c]
  const v = new Float32Array([
    ...tri([-0.28, 0, -2.4], [0.28, 0, -2.4], [0, 0, 3.2]), // 機身
    ...tri([-0.3, 0, 0.9], [-2.8, 0, -1.5], [-0.3, 0, -0.7]), // 左主翼
    ...tri([0.3, 0, 0.9], [0.3, 0, -0.7], [2.8, 0, -1.5]), // 右主翼
    ...tri([-0.2, 0, -1.7], [-1.3, 0, -2.6], [-0.2, 0, -2.2]), // 左尾翼
    ...tri([0.2, 0, -1.7], [0.2, 0, -2.2], [1.3, 0, -2.6]), // 右尾翼
  ])
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(v, 3))
  const body = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }))

  const c = document.createElement('canvas')
  c.width = c.height = 64
  const ctx = c.getContext('2d')
  const grd = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  grd.addColorStop(0, 'rgba(120,190,255,0.9)')
  grd.addColorStop(1, 'rgba(120,190,255,0)')
  ctx.fillStyle = grd
  ctx.fillRect(0, 0, 64, 64)
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
  }))
  glow.scale.set(10, 10, 1)

  const group = new THREE.Group()
  group.add(glow, body)
  group.visible = false
  return group
}

// 這些設定不依賴狀態，放在模組層級；identity 穩定，react-globe.gl 就不會重複更新圖層。
const ringColor = () => (t) => `rgba(255,255,255,${1 - t})`
const labelColor = () => '#ffffff'
const pathColor = () => ['rgba(93,255,176,0.9)', 'rgba(255,184,77,0.9)']
const pPathLat = (p) => p[0]
const pPathLng = (p) => p[1]
const pPathAlt = (p) => p[2]
const pointLabel = (d) => `<div class="tip"><b>${d.iata}</b> · ${d.city}<br/><small>${d.name}</small></div>`

function buildRoutePath(a, b) {
  const dist = haversineKm(a, b)
  const pts = []
  for (let i = 0; i <= ROUTE_SAMPLES; i++) {
    const t = i / ROUTE_SAMPLES
    const p = interpolateGreatCircle(a, b, t)
    pts.push([p.lat, p.lng, routeAltitude(t, dist)])
  }
  return pts
}

const GlobeView = forwardRef(function GlobeView(
  { airports, origin, dest, phase, onPick, onUserMove },
  ref,
) {
  const globeEl = useRef()
  const [size, setSize] = useState({ w: window.innerWidth, h: window.innerHeight })

  // 飛機是直接加進 Three.js 場景的物件，飛行中每個 tick 直接改它的座標，不經過 React 重繪。
  const planeObj = useRef(null)
  const flying = phase === 'FLYING' || phase === 'ARRIVED'

  useEffect(() => {
    const onResize = () => setSize({ w: window.innerWidth, h: window.innerHeight })
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  // 初始視角、使用者拖曳偵測
  useEffect(() => {
    const g = globeEl.current
    if (!g) return
    g.pointOfView({ lat: 23.5, lng: 121, altitude: 2.4 }, 0)
    const controls = g.controls()
    controls.autoRotateSpeed = 0.45
    controls.enableDamping = true
    const start = () => onUserMove?.()
    controls.addEventListener('start', start)
    return () => controls.removeEventListener('start', start)
  }, [onUserMove])

  // 選航線階段：沒選起點時慢速自轉；選好後飛到合適視角
  useEffect(() => {
    const g = globeEl.current
    if (!g) return
    g.controls().autoRotate = phase === 'SELECTING' && !origin
    if (phase === 'SELECTING' || phase === 'BOARDING') {
      if (origin && dest) {
        const mid = interpolateGreatCircle(origin, dest, 0.5)
        const d = haversineKm(origin, dest)
        g.pointOfView({ ...mid, altitude: Math.min(3.2, 1.1 + d / 7000) }, 1200)
      } else if (origin) {
        g.pointOfView({ lat: origin.lat, lng: origin.lng, altitude: 1.8 }, 1000)
      }
    }
  }, [origin, dest, phase])

  // 把飛機模型加進場景
  useEffect(() => {
    const g = globeEl.current
    if (!g) return
    const obj = makePlaneObject()
    g.scene().add(obj)
    planeObj.current = obj
    return () => { g.scene().remove(obj); planeObj.current = null }
  }, [])

  // 依飛行進度 t 擺放飛機：位置在航線上，機頭朝向前方一小段
  const placePlane = useCallback((state) => {
    const g = globeEl.current
    const obj = planeObj.current
    if (!g || !obj || !origin || !dest) return
    const dist = haversineKm(origin, dest)
    const at = (t) => {
      const p = interpolateGreatCircle(origin, dest, t)
      return g.getCoords(p.lat, p.lng, routeAltitude(t, dist))
    }
    const here = at(state.t)
    const step = 0.002
    // 接近終點時改用「剛飛過的方向」，避免前方點與目前點重合
    const look = state.t < 1 - step
      ? at(state.t + step)
      : (() => { const b = at(state.t - step); return { x: 2 * here.x - b.x, y: 2 * here.y - b.y, z: 2 * here.z - b.z } })()
    obj.position.set(here.x, here.y, here.z)
    obj.up.set(here.x, here.y, here.z).normalize() // 機背朝外（地表法線）
    obj.lookAt(look.x, look.y, look.z)
  }, [origin, dest])

  // 命令式 API：App 的飛行迴圈每個 tick 呼叫
  useImperativeHandle(ref, () => ({
    updatePlane(state, follow) {
      const g = globeEl.current
      if (!g) return
      placePlane(state)
      if (follow) g.pointOfView({ lat: state.lat, lng: state.lng, altitude: 1.6 }, 0)
    },
  }), [placePlane])

  // 起飛時顯示飛機並放到起點，其他階段隱藏
  useEffect(() => {
    const obj = planeObj.current
    if (!obj) return
    obj.visible = flying
    if (flying && origin && dest) placePlane({ t: 0 })
  }, [flying, origin, dest, placePlane])

  const routePaths = useMemo(
    () => (origin && dest ? [buildRoutePath(origin, dest)] : []),
    [origin, dest],
  )

  const selected = useMemo(() => [origin, dest].filter(Boolean), [origin, dest])
  const points = flying ? selected : airports

  const pointColor = useCallback(
    (d) => (d === origin ? '#5dffb0' : d === dest ? '#ffb84d' : 'rgba(120, 200, 255, 0.85)'),
    [origin, dest],
  )

  return (
    <Globe
      ref={globeEl}
      width={size.w}
      height={size.h}
      backgroundColor="#030712"
      globeImageUrl={`${BASE}textures/earth-day.jpg`}
      bumpImageUrl={`${BASE}textures/earth-topology.png`}
      atmosphereColor="#6ab7ff"
      atmosphereAltitude={0.2}
      // 機場
      pointsData={points}
      pointLat="lat"
      pointLng="lng"
      pointAltitude={0.012}
      pointRadius={(d) => (d === origin || d === dest ? 0.5 : 0.22)}
      pointColor={pointColor}
      pointLabel={pointLabel}
      onPointClick={phase === 'SELECTING' ? onPick : undefined}
      pointsMerge={false}
      // 起降點的脈動圈與標籤
      ringsData={selected}
      ringColor={ringColor}
      ringMaxRadius={3}
      ringPropagationSpeed={2}
      ringRepeatPeriod={1400}
      labelsData={selected}
      labelLat="lat"
      labelLng="lng"
      labelText={(d) => airportLabel(d)}
      labelSize={1.1}
      labelDotRadius={0}
      labelColor={labelColor}
      labelAltitude={0.03}
      labelResolution={2}
      // 航線（與飛機共用 routeAltitude）
      pathsData={routePaths}
      pathPointLat={pPathLat}
      pathPointLng={pPathLng}
      pathPointAlt={pPathAlt}
      pathColor={pathColor}
      pathStroke={1.2}
      pathDashLength={0.03}
      pathDashGap={0.015}
      pathDashAnimateTime={flying ? 0 : 6000}
      pathTransitionDuration={0}
    />
  )
})

export default memo(GlobeView)
