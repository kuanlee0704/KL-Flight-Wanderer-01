// 從地球貼圖取樣「飛機正下方」的地貌顏色與夜間城市燈火密度，
// 讓窗外的地面會隨著飛行真的從海洋變陸地、沙漠、雪原。
const BASE = import.meta.env.BASE_URL
let loading = null

const loadImg = (url) =>
  new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = url
  })

export function loadGroundSampler() {
  if (!loading) {
    loading = Promise.all([
      loadImg(`${BASE}textures/earth-day.jpg`),
      loadImg(`${BASE}textures/earth-night.jpg`),
    ]).then(([day, night]) => {
      const W = 512, H = 256
      const read = (img) => {
        const c = document.createElement('canvas')
        c.width = W
        c.height = H
        const ctx = c.getContext('2d', { willReadFrequently: true })
        ctx.drawImage(img, 0, 0, W, H)
        return ctx.getImageData(0, 0, W, H).data
      }
      return { W, H, day: read(day), night: read(night) }
    })
  }
  return loading
}

const OFFSETS = [[0, 0], [1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]]

export function sampleGround(s, lat, lng) {
  let r = 0, g = 0, b = 0, city = 0
  for (const [dlat, dlng] of OFFSETS) {
    const la = Math.max(-89.9, Math.min(89.9, lat + dlat))
    const ln = ((((lng + dlng + 180) % 360) + 360) % 360) - 180
    const x = Math.min(s.W - 1, Math.floor(((ln + 180) / 360) * s.W))
    const y = Math.min(s.H - 1, Math.floor(((90 - la) / 180) * s.H))
    const i = (y * s.W + x) * 4
    r += s.day[i]; g += s.day[i + 1]; b += s.day[i + 2]
    const lum = 0.3 * s.night[i] + 0.59 * s.night[i + 1] + 0.11 * s.night[i + 2]
    city += Math.max(0, Math.min(1, (lum - 28) / 110))
  }
  const n = OFFSETS.length
  return { r: r / n, g: g / n, b: b / n, city: city / n }
}
