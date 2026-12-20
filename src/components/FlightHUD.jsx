import { SPEEDS } from './RoutePanel.jsx'
import { fmtClock, fmtKm, fmtLat, fmtLng, m2ft } from '../utils/format.js'

export default function FlightHUD({ hud, origin, dest, ticket, scale, follow, view, onScale, onFollow, onView }) {
  if (!hud) return null
  const compact = view === 'WINDOW'
  const remainRealSec = hud.remainingHours * 3600
  return (
    <div className={`hud ${compact ? 'compact' : ''}`}>
      <div className="hud-top">
        <b>{ticket.flightNo}</b>
        <span>{origin.iata} → {dest.iata}</span>
        <span className="muted">座位 {ticket.seat}</span>
      </div>

      {compact ? (
        <div className="hud-inline">
          <span><small>高度</small><b>{m2ft(hud.altitudeM).toLocaleString('en-US')} ft</b></span>
          <span><small>地速</small><b>{Math.round(hud.speedKmh)} km/h</b></span>
          <span><small>剩餘</small><b>{fmtKm(hud.remainingKm)} km · {fmtClock(remainRealSec)}</b></span>
          <span className="muted">{fmtLat(hud.lat)} {fmtLng(hud.lng)}</span>
        </div>
      ) : (
        <div className="hud-grid">
          <div><small>高度</small><b>{m2ft(hud.altitudeM).toLocaleString('en-US')}</b><em>ft</em></div>
          <div><small>地速</small><b>{Math.round(hud.speedKmh)}</b><em>km/h</em></div>
          <div><small>剩餘距離</small><b>{fmtKm(hud.remainingKm)}</b><em>km</em></div>
          <div><small>剩餘時間</small><b>{fmtClock(remainRealSec)}</b><em>實際</em></div>
          <div><small>位置</small><b className="coord">{fmtLat(hud.lat)}<br />{fmtLng(hud.lng)}</b></div>
        </div>
      )}

      <div className="progress"><i style={{ width: `${hud.t * 100}%` }} /></div>

      <div className="hud-controls">
        <div className="seg">
          <button className={compact ? 'on' : ''} onClick={() => onView('WINDOW')}>🪟 靠窗視角</button>
          <button className={!compact ? 'on' : ''} onClick={() => onView('GLOBE')}>🌍 地球視角</button>
          {!compact && (
            <button className={follow ? 'on' : ''} onClick={onFollow}>
              {follow ? '📍 跟隨中' : '回到飛機'}
            </button>
          )}
        </div>
        <div className="seg">
          {SPEEDS.map((s) => (
            <button key={s.v} className={s.v === scale ? 'on' : ''} onClick={() => onScale(s.v)}>{s.label}</button>
          ))}
        </div>
      </div>
    </div>
  )
}
