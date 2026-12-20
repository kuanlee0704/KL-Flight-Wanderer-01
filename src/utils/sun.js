// 太陽位置（簡化的天文公式，誤差約 1°，足夠用來決定天色）。
// 回傳 elevation（地平線以上的高度角，度）與 azimuth（從北順時針，度）。
const rad = (d) => (d * Math.PI) / 180
const deg = (r) => (r * 180) / Math.PI
const norm = (d) => ((d % 360) + 360) % 360

export function sunPosition(date, lat, lng) {
  const jd = date.getTime() / 86400000 + 2440587.5
  const n = jd - 2451545.0
  const L = norm(280.46 + 0.9856474 * n) // 平黃經
  const g = rad(norm(357.528 + 0.9856003 * n)) // 平近點角
  const lambda = rad(L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) // 黃經
  const eps = rad(23.439 - 0.0000004 * n)
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lambda), Math.cos(lambda))
  const dec = Math.asin(Math.sin(eps) * Math.sin(lambda))
  const gmst = norm((18.697374558 + 24.06570982441908 * n) * 15) // 度
  const ha = rad(norm(gmst + lng) - deg(ra)) // 時角（向西為正）
  const φ = rad(lat)
  const elevation = Math.asin(Math.sin(φ) * Math.sin(dec) + Math.cos(φ) * Math.cos(dec) * Math.cos(ha))
  const azimuth = Math.atan2(Math.sin(ha), Math.cos(ha) * Math.sin(φ) - Math.tan(dec) * Math.cos(φ)) + Math.PI
  return { elevation: deg(elevation), azimuth: norm(deg(azimuth)) }
}

/**
 * 在「出發地當地太陽日」內，找出太陽高度角通過 targetE 的時間（毫秒），找不到回傳 null
 * （極圈附近可能整天都在 targetE 之上或之下）。
 * rising = true 找上升（日出方向），false 找下降（日落方向）。
 */
export function findSunCrossing(refDate, lat, lng, targetE, rising) {
  const d = new Date(refDate)
  d.setUTCHours(0, 0, 0, 0)
  const dayStart = d.getTime() - (lng / 15) * 3600000 // 當地太陽時午夜
  const step = 180000 // 3 分鐘
  let prev = sunPosition(new Date(dayStart), lat, lng).elevation
  for (let ms = step; ms <= 86400000; ms += step) {
    const cur = sunPosition(new Date(dayStart + ms), lat, lng).elevation
    const crossed = rising ? prev < targetE && cur >= targetE : prev > targetE && cur <= targetE
    if (crossed) return dayStart + ms
    prev = cur
  }
  return null
}
