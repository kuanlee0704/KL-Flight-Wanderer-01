// 天空色彩：依「太陽高度角」在關鍵影格之間插值。
const KEYS = [
  { e: -18, top: [2, 4, 13], hor: [8, 14, 32] }, // 深夜
  { e: -9, top: [8, 16, 46], hor: [36, 36, 74] }, // 天文／航海曙暮光
  { e: -3, top: [30, 52, 105], hor: [214, 112, 84] }, // 日出日落前後的橘紅
  { e: 3, top: [58, 100, 170], hor: [255, 172, 104] },
  { e: 10, top: [72, 128, 200], hor: [255, 216, 172] },
  { e: 25, top: [60, 135, 225], hor: [204, 230, 255] },
  { e: 60, top: [40, 120, 225], hor: [172, 215, 255] },
]

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const lerp = (a, b, t) => a + (b - a) * t
export const mixRgb = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]
export const css = (c, a = 1) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a})`

export function skyColors(e) {
  if (e <= KEYS[0].e) return { top: KEYS[0].top, hor: KEYS[0].hor }
  const last = KEYS[KEYS.length - 1]
  if (e >= last.e) return { top: last.top, hor: last.hor }
  for (let i = 0; i < KEYS.length - 1; i++) {
    const a = KEYS[i], b = KEYS[i + 1]
    if (e >= a.e && e <= b.e) {
      const t = (e - a.e) / (b.e - a.e)
      return { top: mixRgb(a.top, b.top, t), hor: mixRgb(a.hor, b.hor, t) }
    }
  }
}

/** 白天程度：0 = 夜晚，1 = 白天 */
export const daylight = (e) => clamp((e + 6) / 16)
/** 曙暮光強度：日出日落前後最強 */
export const twilight = (e) => clamp(1 - Math.abs(e + 1) / 8)
