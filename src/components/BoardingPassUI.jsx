import { createFlight } from '../utils/flightMath.js'
import { fmtDuration, fmtKm } from '../utils/format.js'
import { DEPARTURES } from './RoutePanel.jsx'

export default function BoardingPassUI({ origin, dest, ticket, scale, depart, onTakeoff, onCancel }) {
  const flight = createFlight(origin, dest, scale)
  const d = new Date(ticket.date)

  return (
    <div className="overlay">
      <div className="boarding-pass">
        <div className="bp-head">
          <span>FLIGHT WANDERER AIRLINES</span>
          <span>BOARDING PASS · 登機證</span>
        </div>
        <div className="bp-route">
          <div>
            <div className="code">{origin.iata}</div>
            <div className="city">{origin.city}</div>
            <div className="country">{origin.country}</div>
          </div>
          <div className="bp-plane">✈<small>{fmtKm(flight.distanceKm)} km</small></div>
          <div>
            <div className="code">{dest.iata}</div>
            <div className="city">{dest.city}</div>
            <div className="country">{dest.country}</div>
          </div>
        </div>
        <div className="bp-grid">
          <div><small>航班</small><b>{ticket.flightNo}</b></div>
          <div><small>座位</small><b>{ticket.seat}</b><em>靠窗</em></div>
          <div><small>登機門</small><b>{ticket.gate}</b></div>
          <div><small>出發時段</small><b>{DEPARTURES.find((x) => x.v === depart)?.label}</b></div>
          <div><small>飛行時間</small><b>{fmtDuration(flight.realHours)}</b></div>
          <div><small>倍率</small><b>{scale === 1 ? '即時' : `${scale}×`}</b></div>
        </div>
        <div className="bp-actions">
          <button onClick={onCancel}>返回</button>
          <button className="primary" onClick={onTakeoff}>🔔 繫好安全帶，起飛</button>
        </div>
      </div>
    </div>
  )
}
