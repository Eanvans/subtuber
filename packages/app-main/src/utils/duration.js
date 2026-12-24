/** 时长（秒数、"2h37m33s" 或 "PT1H51M56S"）转为秒；无法识别时返回 null */
export function parseDuration(value) {
  if (value === null || value === undefined || value === '') return null
  const text = String(value).trim()
  if (/^\d+$/.test(text)) return Number(text)
  const match = /^(?:P(?:(\d+)D)?T?)?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/i.exec(text)
  if (!match) return null
  const [days, hours, minutes, seconds] = match.slice(1).map(part => Number(part || 0))
  return days * 86400 + hours * 3600 + minutes * 60 + seconds
}

/** 秒数转为时间码，例如 01:51:56 或 09:30 */
export function formatClock(totalSeconds) {
  const seconds = Math.max(0, Math.floor(totalSeconds))
  const hours = Math.floor(seconds / 3600)
  const parts = [Math.floor(seconds % 3600 / 60), seconds % 60]
  if (hours) parts.unshift(hours)
  return parts.map(part => String(part).padStart(2, '0')).join(':')
}

/** 秒数转为中文时长，例如 4 小时 12 分 */
export function formatHours(totalSeconds) {
  const minutes = Math.round(totalSeconds / 60)
  const hours = Math.floor(minutes / 60)
  if (!hours) return `${minutes} 分钟`
  return minutes % 60 ? `${hours} 小时 ${minutes % 60} 分` : `${hours} 小时`
}
