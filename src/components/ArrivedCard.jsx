import { fmtDuration, fmtKm } from '../utils/format.js'

export default function ArrivedCard({ stamp, onAgain }) {
  return (
    <div className="overlay">
      <div className="arrived">
        <p className="muted">歡迎抵達</p>
        <h2>{stamp.city}</h2>
        <p className="muted">{stamp.country}</p>

        <div className="stamp" style={{ '--rot': `${stamp.rot}deg` }}>
          <div className="stamp-in">
            <small>ARRIVED</small>
            <b>{stamp.iata}</b>
            <small>{new Date(stamp.date).toLocaleDateString('zh-TW')}</small>
          </div>
        </div>

        <p>{fmtKm(stamp.distanceKm)} 公里 · {fmtDuration(stamp.hours)} · 航班 {stamp.flightNo}</p>
        <p className="muted small">這枚入境章已存進你的護照（保存在這個瀏覽器）。</p>
        <button className="primary" onClick={onAgain}>再飛一趟</button>
      </div>
    </div>
  )
}
