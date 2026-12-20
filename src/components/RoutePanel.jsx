import { useEffect, useState } from 'react'
import { createFlight } from '../utils/flightMath.js'
import { airportLabel, fmtDuration, fmtKm } from '../utils/format.js'

export const SPEEDS = [
  { v: 1, label: '1× 即時' },
  { v: 30, label: '30×' },
  { v: 60, label: '60×' },
  { v: 120, label: '120×' },
  { v: 300, label: '300×' },
]

function AirportInput({ label, airports, value, onChange, color }) {
  const [text, setText] = useState('')
  useEffect(() => setText(value ? airportLabel(value) : ''), [value])

  const handle = (e) => {
    const v = e.target.value
    setText(v)
    const code = v.trim().slice(0, 3).toUpperCase()
    const hit = airports.find((a) => airportLabel(a) === v || a.iata === code)
    if (hit && (v.length === 3 || airportLabel(hit) === v)) onChange(hit)
    else if (!v) onChange(null)
  }

  return (
    <label className="field">
      <span className="field-label" style={{ color }}>{label}</span>
      <input
        list="airport-list"
        value={text}
        onChange={handle}
        placeholder="輸入代碼或城市，如 TPE"
        spellCheck={false}
      />
    </label>
  )
}

export const DEPARTURES = [
  { v: 'now', label: '現在' },
  { v: 'dawn', label: '🌅 日出前（依當天實際日出）' },
  { v: 9, label: '上午' },
  { v: 12.5, label: '正午' },
  { v: 'dusk', label: '🌇 日落前（依當天實際日落）' },
  { v: 23, label: '🌙 深夜' },
]

export default function RoutePanel({ airports, origin, dest, scale, depart, onScale, onDepart, onOrigin, onDest, onBoard }) {
  const flight = origin && dest && origin !== dest ? createFlight(origin, dest, scale) : null
  const tooShort = flight && flight.distanceKm < 80

  return (
    <div className="panel route-panel">
      <h2>選擇航線</h2>
      <p className="hint">點擊地球上的機場，或在下方輸入。第一個點是出發地，第二個是目的地。</p>

      <datalist id="airport-list">
        {airports.map((a) => <option key={a.iata} value={airportLabel(a)}>{a.name}</option>)}
      </datalist>

      <AirportInput label="出發地" color="#5dffb0" airports={airports} value={origin} onChange={onOrigin} />
      <AirportInput label="目的地" color="#ffb84d" airports={airports} value={dest} onChange={onDest} />

      {flight && !tooShort && (
        <div className="route-stats">
          <div><b>{fmtKm(flight.distanceKm)}</b><small>公里</small></div>
          <div><b>{fmtDuration(flight.realHours)}</b><small>真實飛行時間</small></div>
          <div><b>{fmtDuration(flight.totalSeconds / 3600)}</b><small>遊戲內 ({scale}×)</small></div>
        </div>
      )}
      {tooShort && <p className="warn">兩地距離太近，請換一個目的地。</p>}

      <div className="field">
        <span className="field-label">時間倍率</span>
        <div className="seg">
          {SPEEDS.map((s) => (
            <button key={s.v} className={s.v === scale ? 'on' : ''} onClick={() => onScale(s.v)}>{s.label}</button>
          ))}
        </div>
      </div>

      <div className="field">
        <span className="field-label">出發時段（出發地當地太陽時間）</span>
        <div className="seg">
          {DEPARTURES.map((d) => (
            <button key={d.v} className={d.v === depart ? 'on' : ''} onClick={() => onDepart(d.v)}>{d.label}</button>
          ))}
        </div>
      </div>

      <button className="primary" disabled={!flight || tooShort} onClick={onBoard}>
        前往登機 →
      </button>
    </div>
  )
}
