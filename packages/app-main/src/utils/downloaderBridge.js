const BRIDGE_URL = 'http://127.0.0.1:38641'
const REQUEST_TIMEOUT_MS = 1200

async function bridgeFetch(path, options = {}) {
  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)

  try {
    return await fetch(`${BRIDGE_URL}${path}`, {
      ...options,
      cache: 'no-store',
      signal: controller.signal
    })
  } finally {
    window.clearTimeout(timeout)
  }
}

export async function checkDownloaderBridge() {
  let response
  try {
    response = await bridgeFetch('/health')
  } catch {
    throw new Error('没有检测到正在运行的 SubTuber Downloader，请先启动桌面端后重试。')
  }

  if (!response.ok) throw new Error('SubTuber Downloader 暂时无法连接，请稍后重试。')
  const payload = await response.json()
  if (payload?.available !== true) throw new Error('SubTuber Downloader 暂时无法连接，请稍后重试。')
  return payload
}

export async function sendVODDownloadRequest(request) {
  await checkDownloaderBridge()

  let response
  try {
    response = await bridgeFetch('/download-vod', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request)
    })
  } catch {
    throw new Error('无法将下载任务发送到 SubTuber Downloader，请确认桌面端仍在运行。')
  }

  let payload = {}
  try {
    payload = await response.json()
  } catch {
    // The native bridge can return an empty body on an unexpected error.
  }
  if (!response.ok) throw new Error(payload?.error || '下载任务发送失败，请稍后重试。')
  return payload
}

/** 把领取到的协助任务放进桌面端的下载队列 */
export async function sendAssistJob(job) {
  const response = await bridgeFetch('/assist', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(job)
  })
  if (!response.ok) throw new Error('桌面端没有接受协助任务。')
}
