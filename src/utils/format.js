export const fmtDuration = (hours) => {
  const m = Math.max(0, Math.round(hours * 60))
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`
}

export const fmtClock = (seconds) => {
  const s = Math.max(0, Math.round(seconds))
  const mm = Math.floor(s / 60)
  return mm >= 60
    ? `${Math.floor(mm / 60)}:${String(mm % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
    : `${mm}:${String(s % 60).padStart(2, '0')}`
}

export const fmtLat = (v) => `${Math.abs(v).toFixed(2)}° ${v >= 0 ? 'N' : 'S'}`
export const fmtLng = (v) => `${Math.abs(v).toFixed(2)}° ${v >= 0 ? 'E' : 'W'}`
export const m2ft = (m) => Math.round(m * 3.28084)
export const fmtKm = (km) => Math.round(km).toLocaleString('en-US')
export const airportLabel = (a) => `${a.iata} · ${a.city}`
