// 音效：全部用 Web Audio API 即時合成，不需要任何音檔。
// 瀏覽器規定音訊必須由使用者操作（點擊）後才能啟動，所以這些函式都應由按鈕事件呼叫。
let ctx = null
let master = null
let hum = null
let muted = false

function getCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext
    ctx = new AC()
    master = ctx.createGain()
    master.gain.value = muted ? 0 : 1
    master.connect(ctx.destination)
  }
  if (ctx.state === 'suspended') ctx.resume()
  return ctx
}

export function setMuted(m) {
  muted = m
  if (master && ctx) master.gain.setTargetAtTime(m ? 0 : 1, ctx.currentTime, 0.05)
}
export const isMuted = () => muted

/** 安全帶提示音「叮咚」 */
export function chime() {
  const c = getCtx()
  const now = c.currentTime
  ;[[880, 0], [659, 0.5]].forEach(([freq, off]) => {
    const osc = c.createOscillator()
    const g = c.createGain()
    osc.type = 'sine'
    osc.frequency.value = freq
    g.gain.setValueAtTime(0.0001, now + off)
    g.gain.exponentialRampToValueAtTime(0.25, now + off + 0.03)
    g.gain.exponentialRampToValueAtTime(0.0001, now + off + 1.4)
    osc.connect(g).connect(master)
    osc.start(now + off)
    osc.stop(now + off + 1.5)
  })
}

/** 機艙引擎低頻白噪音（棕色噪音 + 低通），淡入 */
export function startHum(fadeSec = 4) {
  const c = getCtx()
  if (hum) return
  const len = c.sampleRate * 6
  const buf = c.createBuffer(1, len, c.sampleRate)
  const data = buf.getChannelData(0)
  let last = 0
  for (let i = 0; i < len; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02
    data[i] = last * 3.5
  }
  // 頭尾做淡入淡出，避免循環接縫的爆音
  const edge = Math.floor(c.sampleRate * 0.25)
  for (let i = 0; i < edge; i++) {
    const k = i / edge
    data[i] *= k
    data[len - 1 - i] *= k
  }
  const src = c.createBufferSource()
  src.buffer = buf
  src.loop = true
  const lp = c.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.value = 500
  const g = c.createGain()
  g.gain.value = 0.0001
  g.gain.exponentialRampToValueAtTime(0.5, c.currentTime + fadeSec)
  src.connect(lp).connect(g).connect(master)
  src.start()
  hum = { src, g }
}

export function stopHum(fadeSec = 2) {
  if (!hum || !ctx) return
  const { src, g } = hum
  hum = null
  g.gain.cancelScheduledValues(ctx.currentTime)
  g.gain.setValueAtTime(Math.max(g.gain.value, 0.0001), ctx.currentTime)
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + fadeSec)
  src.stop(ctx.currentTime + fadeSec + 0.1)
}
