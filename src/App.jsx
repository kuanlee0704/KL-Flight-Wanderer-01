import { useCallback, useEffect, useRef, useState } from 'react'
import GlobeView from './components/GlobeView.jsx'
import RoutePanel from './components/RoutePanel.jsx'
import BoardingPassUI from './components/BoardingPassUI.jsx'
import FlightHUD from './components/FlightHUD.jsx'
import ArrivedCard from './components/ArrivedCard.jsx'
import PassportModal from './components/PassportModal.jsx'
import WindowView from './components/WindowView.jsx'
import { createFlight, flightStateAt } from './utils/flightMath.js'
import { findSunCrossing } from './utils/sun.js'
import { chime, startHum, stopHum, setMuted, isMuted } from './utils/sound.js'
import { makeTicket } from './game/ticket.js'
import { addStamp, loadPassport } from './game/passport.js'

const BASE = import.meta.env.BASE_URL

/**
 * 狀態機：SELECTING（選航線）→ BOARDING（登機證）→ FLYING（飛行）→ ARRIVED（抵達蓋章）
 */
export default function App() {
  const [airports, setAirports] = useState([])
  const [phase, setPhase] = useState('SELECTING')
  const [sel, setSel] = useState({ origin: null, dest: null })
  const [ticket, setTicket] = useState(null)
  const [scale, setScale] = useState(60)
  const [follow, setFollow] = useState(true)
  const [view, setView] = useState('GLOBE') // GLOBE | WINDOW
  const [depart, setDepart] = useState('now') // 'now' 或出發地當地太陽時（小時）
  const [hud, setHud] = useState(null)
  const [stamp, setStamp] = useState(null)
  const [showPassport, setShowPassport] = useState(false)
  const [stampCount, setStampCount] = useState(() => loadPassport().stamps.length)
  const [mute, setMute] = useState(false)

  const globeRef = useRef()
  // 飛行迴圈需要讀取最新值，但不能因它們改變而重啟迴圈，所以放進 ref
  const scaleRef = useRef(scale)
  const followRef = useRef(follow)
  const phaseRef = useRef(phase)
  const departRef = useRef(depart)
  departRef.current = depart
  scaleRef.current = scale
  followRef.current = follow
  phaseRef.current = phase

  useEffect(() => {
    fetch(`${BASE}data/airports.json`).then((r) => r.json()).then(setAirports)
  }, [])

  const onPick = useCallback((a) => {
    setSel((s) => {
      if (!s.origin || s.dest) return { origin: a, dest: null }
      if (a === s.origin) return s
      return { ...s, dest: a }
    })
  }, [])
  const setOrigin = useCallback((a) => setSel((s) => ({ ...s, origin: a })), [])
  const setDest = useCallback((a) => setSel((s) => ({ ...s, dest: a })), [])
  const onUserMove = useCallback(() => {
    if (phaseRef.current === 'FLYING') setFollow(false)
  }, [])

  const board = () => {
    setTicket(makeTicket())
    chime() // 在使用者點擊中啟動音訊
    setPhase('BOARDING')
  }

  const takeoff = () => {
    startHum()
    setHud(null)
    setFollow(true)
    setView('WINDOW')
    setPhase('FLYING')
  }

  // 飛行迴圈：用 setInterval 而非 requestAnimationFrame，
  // 這樣分頁被切到背景時時間仍會往前走（適合當背景氛圍使用）。
  useEffect(() => {
    if (phase !== 'FLYING') return
    const { origin, dest } = sel
    let depart = departRef.current
    const flight = createFlight(origin, dest)
    // 模擬時鐘：決定窗外的天色。以出發地當地「太陽時」換算成 UTC。
    let startMs = Date.now()
    if (depart === 'dawn' || depart === 'dusk') {
      // 日出前：太陽從 -8° 升起時出發；日落前：太陽下降到 +8° 時出發。
      // 極夜／永晝找不到時，退回固定鐘點。
      const hit = depart === 'dawn'
        ? findSunCrossing(new Date(), origin.lat, origin.lng, -8, true)
        : findSunCrossing(new Date(), origin.lat, origin.lng, 8, false)
      if (hit) startMs = hit
      else depart = depart === 'dawn' ? 6 : 17
    }
    if (typeof depart === 'number') {
      const d = new Date()
      d.setUTCHours(0, 0, 0, 0)
      const utcHour = (((depart - origin.lng / 15) % 24) + 24) % 24
      startMs = d.getTime() + utcHour * 3600000
    }
    let realElapsed = 0 // 已飛行的「真實」秒數
    let last = performance.now()
    let lastHud = 0

    const id = setInterval(() => {
      const now = performance.now()
      realElapsed += ((now - last) / 1000) * scaleRef.current
      last = now
      const s = flightStateAt(flight, realElapsed)
      s.simTime = startMs + realElapsed * 1000
      globeRef.current?.updatePlane(s, followRef.current)
      if (now - lastHud > 100 || s.done) { lastHud = now; setHud(s) }

      if (s.done) {
        clearInterval(id)
        stopHum()
        chime()
        const st = {
          iata: dest.iata, city: dest.city, country: dest.country,
          from: origin.iata, flightNo: ticket.flightNo,
          distanceKm: flight.distanceKm, hours: flight.realHours,
          date: new Date().toISOString(), rot: Math.round(Math.random() * 16 - 8),
        }
        addStamp(st)
        setStampCount(loadPassport().stamps.length)
        setStamp(st)
        setView('GLOBE')
        setPhase('ARRIVED')
      }
    }, 50)

    return () => { clearInterval(id) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase])

  // 離開頁面或中途結束時關掉引擎聲
  useEffect(() => () => stopHum(0.1), [])

  const again = () => {
    // 新航程從剛降落的機場開始
    setSel({ origin: sel.dest, dest: null })
    setStamp(null)
    setTicket(null)
    setHud(null)
    setPhase('SELECTING')
  }

  const abort = () => {
    stopHum()
    setHud(null)
    setView('GLOBE')
    setPhase('SELECTING')
  }

  const toggleMute = () => { setMuted(!isMuted()); setMute(isMuted()) }

  return (
    <>
      <GlobeView
        ref={globeRef}
        airports={airports}
        origin={sel.origin}
        dest={sel.dest}
        phase={phase}
        onPick={onPick}
        onUserMove={onUserMove}
      />

      <header className="topbar">
        <div className="brand">✈ Flight Wanderer</div>
        <div className="top-actions">
          <button onClick={() => setShowPassport(true)}>🛂 護照 ({stampCount})</button>
          <button onClick={toggleMute} title="靜音">{mute ? '🔇' : '🔊'}</button>
          {phase === 'FLYING' && <button onClick={abort}>結束飛行</button>}
        </div>
      </header>

      {phase === 'SELECTING' && (
        <RoutePanel
          airports={airports}
          origin={sel.origin}
          dest={sel.dest}
          scale={scale}
          depart={depart}
          onScale={setScale}
          onDepart={setDepart}
          onOrigin={setOrigin}
          onDest={setDest}
          onBoard={board}
        />
      )}

      {phase === 'BOARDING' && (
        <BoardingPassUI
          origin={sel.origin} dest={sel.dest} ticket={ticket} scale={scale} depart={depart}
          onTakeoff={takeoff} onCancel={() => setPhase('SELECTING')}
        />
      )}

      {phase === 'FLYING' && (
        <FlightHUD
          hud={hud} origin={sel.origin} dest={sel.dest} ticket={ticket}
          scale={scale} follow={follow} view={view} onScale={setScale}
          onFollow={() => setFollow(true)}
          onView={setView}
        />
      )}

      {phase === 'FLYING' && view === 'WINDOW' && hud && (
        <WindowView hud={hud} side={ticket.seat.slice(-1)} scale={scale} />
      )}

      {phase === 'ARRIVED' && stamp && <ArrivedCard stamp={stamp} onAgain={again} />}
      {showPassport && <PassportModal onClose={() => setShowPassport(false)} />}

      <footer className="credits">
        地球貼圖 NASA Blue Marble · 機場資料 OpenFlights (ODbL) · 3D：Three.js / globe.gl
      </footer>
    </>
  )
}
