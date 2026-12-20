// 用法：node scripts/build-airports.mjs airports.dat routes.dat [數量=600]
// 資料來源：OpenFlights (ODbL) https://github.com/jpatokal/openflights
// 以「航線數量」排序，保留最繁忙的機場，輸出精簡 JSON。
import fs from 'node:fs'

const [airportsPath, routesPath, limitArg] = process.argv.slice(2)
const limit = Number(limitArg) || 600

function parseCsvLine(line) {
  const out = []
  let cur = '', q = false
  for (let i = 0; i < line.length; i++) {
    const c = line[i]
    if (q) {
      if (c === '"' && line[i + 1] === '"') { cur += '"'; i++ }
      else if (c === '"') q = false
      else cur += c
    } else if (c === '"') q = true
    else if (c === ',') { out.push(cur); cur = '' }
    else cur += c
  }
  out.push(cur)
  return out
}

const count = new Map()
for (const line of fs.readFileSync(routesPath, 'utf8').split('\n')) {
  if (!line.trim()) continue
  const f = parseCsvLine(line)
  for (const code of [f[2], f[4]]) count.set(code, (count.get(code) || 0) + 1)
}

const list = []
for (const line of fs.readFileSync(airportsPath, 'utf8').split('\n')) {
  if (!line.trim()) continue
  const f = parseCsvLine(line)
  const [, name, city, country, iata, , lat, lng] = f
  if (!iata || iata === '\\N' || f[12] !== 'airport') continue
  const n = count.get(iata) || 0
  if (n === 0) continue
  list.push({ iata, name, city, country, lat: +(+lat).toFixed(4), lng: +(+lng).toFixed(4), routes: n })
}
list.sort((a, b) => b.routes - a.routes)
const top = list.slice(0, limit)
fs.writeFileSync('public/data/airports.json', JSON.stringify(top))
console.log(`wrote ${top.length} airports; smallest has ${top.at(-1).routes} routes`)
