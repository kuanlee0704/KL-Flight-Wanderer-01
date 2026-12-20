import { loadPassport, passportTotals } from '../game/passport.js'
import { fmtDuration, fmtKm } from '../utils/format.js'

export default function PassportModal({ onClose }) {
  const p = loadPassport()
  const t = passportTotals(p)
  const stamps = [...p.stamps].reverse()

  return (
    <div className="overlay" onClick={onClose}>
      <div className="passport" onClick={(e) => e.stopPropagation()}>
        <div className="passport-head">
          <h2>🛂 我的護照</h2>
          <button onClick={onClose}>✕</button>
        </div>
        <div className="route-stats">
          <div><b>{t.flights}</b><small>航班</small></div>
          <div><b>{t.airports}</b><small>機場</small></div>
          <div><b>{t.countries}</b><small>國家／地區</small></div>
          <div><b>{fmtKm(t.km)}</b><small>公里</small></div>
          <div><b>{fmtDuration(t.hours)}</b><small>飛行時數</small></div>
        </div>
        {stamps.length === 0 ? (
          <p className="muted">還沒有任何入境章，去飛第一趟吧！</p>
        ) : (
          <ul className="stamp-list">
            {stamps.map((s, i) => (
              <li key={i}>
                <b>{s.iata}</b>
                <span>{s.city}, {s.country}</span>
                <small>{new Date(s.date).toLocaleDateString('zh-TW')} · {fmtKm(s.distanceKm)} km</small>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
