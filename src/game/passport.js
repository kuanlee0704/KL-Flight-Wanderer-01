// 護照章與飛行日誌：全部存在瀏覽器 localStorage，不需要後端。
const KEY = 'flight-wanderer:passport:v1'

export function loadPassport() {
  try {
    const p = JSON.parse(localStorage.getItem(KEY))
    if (p && Array.isArray(p.stamps)) return p
  } catch { /* 無痕模式或資料損毀時忽略 */ }
  return { stamps: [] }
}

export function addStamp(stamp) {
  const p = loadPassport()
  p.stamps.push(stamp)
  try { localStorage.setItem(KEY, JSON.stringify(p)) } catch { /* 儲存失敗不影響遊玩 */ }
  return p
}

export function passportTotals(p) {
  const airports = new Set()
  const countries = new Set()
  let km = 0, hours = 0
  for (const s of p.stamps) {
    airports.add(s.iata)
    countries.add(s.country)
    km += s.distanceKm
    hours += s.hours
  }
  return { flights: p.stamps.length, airports: airports.size, countries: countries.size, km, hours }
}
