// 隨機產生登機證資訊：航班號、靠窗座位、登機門。
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)]

export function makeTicket() {
  const row = 8 + Math.floor(Math.random() * 38)
  return {
    flightNo: `FW${100 + Math.floor(Math.random() * 900)}`,
    seat: `${row}${pick(['A', 'F'])}`, // 3-3 配置中的靠窗座位
    gate: `${pick(['A', 'B', 'C', 'D'])}${1 + Math.floor(Math.random() * 28)}`,
    date: new Date().toISOString(),
  }
}
