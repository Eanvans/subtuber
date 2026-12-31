/**
 * 格式化平台名称显示
 * @param {string} platform - 平台名称
 * @returns {string} 格式化后的平台名称
 */
export function formatPlatformName(platform) {
  if (!platform) return "未知平台"
  const key = platform.toLowerCase()
  if (key.includes("twitch")) return "Twitch"
  if (key.includes("youtube")) return "YouTube"
  return platform
}

/** 原视频在指定时间的链接；platform 为 twitch 或 youtube */
export function videoTimeUrl(platform, videoId, ms) {
  const seconds = Math.floor(ms / 1000)
  return platform === 'youtube'
    ? `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}&t=${seconds}s`
    : `https://www.twitch.tv/videos/${encodeURIComponent(videoId)}?t=${Math.floor(seconds / 3600)}h${Math.floor(seconds % 3600 / 60)}m${seconds % 60}s`
}

/**
 * 格式化观看人数
 * @param {number} count - 观看人数
 * @returns {string} 格式化后的人数字符串
 */
export function formatViewerCount(count) {
  if (!count) return '0'
  if (count >= 1000) {
    return (count / 1000).toFixed(1) + 'K'
  }
  return count.toString()
}
