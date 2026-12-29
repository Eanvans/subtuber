import { onBeforeUnmount, watch } from 'vue'
import { claimAssistTask, getAssistTasks, releaseAssistTask } from '../api/streamers'
import { checkDownloaderBridge, sendAssistJob } from '../utils/downloaderBridge'
import { showNotification } from '../utils/notification'
import { useAuth } from './useAuth'

const POLL_INTERVAL_MS = 60_000
// Leave the rest for other computers.
const MAX_QUEUED_JOBS = 3

/**
 * 服务器下载不到的录像自动交给本机的 SubTuber Downloader，无需用户操作。
 * 先问服务器有没有任务，有任务才连接本机下载器。
 */
export function useAssistDispatch() {
  const { currentUser } = useAuth()
  let timer = 0
  let stopped = false
  let running = false

  async function dispatch() {
    const tasks = await getAssistTasks()
    if (!tasks.length) return
    const bridge = await checkDownloaderBridge()
    // Older downloaders do not know about assisted downloads.
    if (!bridge.assist || bridge.assist_paused) return
    let sent = 0
    for (const task of tasks.slice(0, Math.max(0, MAX_QUEUED_JOBS - (bridge.assist_queued || 0)))) {
      if (stopped || !currentUser.value) break
      let job
      try {
        job = await claimAssistTask(task.id)
      } catch (error) {
        if (error.status === 409) continue // another computer took it
        throw error
      }
      try {
        await sendAssistJob(job)
        sent += 1
      } catch (error) {
        await releaseAssistTask(job, '网页无法连接桌面端')
        throw error
      }
    }
    if (sent) showNotification(`已将 ${sent} 场录像交给桌面端下载`)
  }

  async function run() {
    clearTimeout(timer)
    if (stopped || running || !currentUser.value) return
    running = true
    try {
      await dispatch()
    } catch {
      // No downloader running, or a temporary network problem: try again later.
    } finally {
      running = false
      if (!stopped) timer = setTimeout(run, POLL_INTERVAL_MS)
    }
  }

  watch(currentUser, () => { void run() }, { immediate: true })
  onBeforeUnmount(() => {
    stopped = true
    clearTimeout(timer)
  })
}
