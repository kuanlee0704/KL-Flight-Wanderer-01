// 飛行數學：大圓距離、球面插值、飛行時間與高度曲線。
// 所有角度輸入輸出皆為「度」，距離為公里，高度為公尺。

const R = 6371 // 地球半徑 (km)
const rad = (d) => (d * Math.PI) / 180
const deg = (r) => (r * 180) / Math.PI

export const CRUISE_SPEED_KMH = 850
export const CRUISE_ALT_M = 10668 // 35,000 ft

/** Haversine：兩點間的大圓距離 (km) */
export function haversineKm(a, b) {
  const dLat = rad(b.lat - a.lat)
  const dLng = rad(b.lng - a.lng)
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)))
}

/** 球面線性插值 (slerp)：t ∈ [0,1] → {lat, lng}。自動處理跨越國際換日線。 */
export function interpolateGreatCircle(a, b, t) {
  const d = haversineKm(a, b) / R // 弧度
  if (d < 1e-9) return { lat: a.lat, lng: a.lng }
  const A = Math.sin((1 - t) * d) / Math.sin(d)
  const B = Math.sin(t * d) / Math.sin(d)
  const x = A * Math.cos(rad(a.lat)) * Math.cos(rad(a.lng)) + B * Math.cos(rad(b.lat)) * Math.cos(rad(b.lng))
  const y = A * Math.cos(rad(a.lat)) * Math.sin(rad(a.lng)) + B * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng))
  const z = A * Math.sin(rad(a.lat)) + B * Math.sin(rad(b.lat))
  return { lat: deg(Math.atan2(z, Math.hypot(x, y))), lng: deg(Math.atan2(y, x)) }
}

/** 航向角 (0=北, 90=東)，t 位置朝終點的方向 */
export function bearingDeg(from, to) {
  const φ1 = rad(from.lat), φ2 = rad(to.lat)
  const Δλ = rad(to.lng - from.lng)
  const y = Math.sin(Δλ) * Math.cos(φ2)
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ)
  return (deg(Math.atan2(y, x)) + 360) % 360
}

/** 真實飛行時間（小時）：巡航 + 起降固定損耗 */
export function realFlightHours(distanceKm) {
  return distanceKm / CRUISE_SPEED_KMH + 0.5
}

/**
 * 高度曲線（梯形）：爬升 → 巡航 → 下降。
 * 短程航班來不及升到巡航高度，會自動降低最高點。
 */
export function altitudeAt(t, realHours) {
  const climbH = 0.3, descentH = 0.4 // 真實小時
  const total = Math.max(realHours, 0.2)
  let c = climbH / total, d = descentH / total
  let peak = CRUISE_ALT_M
  if (c + d > 1) { // 短程：等比例縮短，並降低峰值
    const s = 1 / (c + d)
    peak *= s
    c *= s
    d *= s
  }
  const ease = (x) => x * x * (3 - 2 * x) // smoothstep
  if (t < c) return peak * ease(t / c)
  if (t > 1 - d) return peak * ease((1 - t) / d)
  return peak
}

/** 目前地速 (km/h)：起降階段較慢 */
export function speedAt(t, realHours) {
  const alt = altitudeAt(t, realHours)
  return 250 + (CRUISE_SPEED_KMH - 250) * (alt / CRUISE_ALT_M)
}

/**
 * 建立一趟飛行：
 * timeScale = 加速倍率（1 = 即時；60 = 1 秒代表 1 分鐘）
 */
export function createFlight(origin, dest, timeScale = 60) {
  const distanceKm = haversineKm(origin, dest)
  const realHours = realFlightHours(distanceKm)
  return {
    origin, dest, distanceKm, realHours, timeScale,
    totalSeconds: (realHours * 3600) / timeScale, // 動畫實際要跑幾秒
  }
}

/**
 * 給定「真實飛行秒數」（已飛了多久，不是動畫秒數），回傳完整飛行狀態。
 * 用真實秒數計算，玩家飛行中途切換倍速也不會讓進度跳動。
 */
export function flightStateAt(flight, realElapsedSec) {
  const t = Math.min(1, Math.max(0, realElapsedSec / (flight.realHours * 3600)))
  const pos = interpolateGreatCircle(flight.origin, flight.dest, t)
  const ahead = interpolateGreatCircle(flight.origin, flight.dest, Math.min(1, t + 0.001))
  return {
    t,
    ...pos,
    altitudeM: altitudeAt(t, flight.realHours),
    speedKmh: speedAt(t, flight.realHours),
    heading: t >= 1 ? bearingDeg(pos, flight.dest) : bearingDeg(pos, ahead),
    remainingHours: flight.realHours * (1 - t),
    remainingKm: flight.distanceKm * (1 - t),
    done: t >= 1,
  }
}
