<template>
  <div class="pause-region" role="status">
    <div v-if="pause" class="pause-notice">
      <i class="bi bi-exclamation-triangle" aria-hidden="true"></i>
      <div>
        <p class="pause-title">转录服务出错，转录队列已暂停</p>
        <p>预计 {{ formatCreatedAt(pause.resume_at) }} 自动重试。排队中的录像会保留；如果你打开了桌面端 SubTuber Downloader，它会自动协助处理。</p>
        <p class="pause-reason">原因：{{ pause.reason }}</p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { onBeforeUnmount, ref } from 'vue'
import { getTranscriptionQueueStatus } from '../api/streamers'
import { formatCreatedAt } from '../utils/dateFormat'

const POLL_INTERVAL_MS = 30_000
const pause = ref(null)
let pollTimer = 0
let stopped = false

async function refresh() {
  try {
    const status = await getTranscriptionQueueStatus()
    pause.value = status?.paused ? status : null
  } catch {
    // Keep the last known state; the next poll tries again.
  }
  if (!stopped) pollTimer = setTimeout(refresh, POLL_INTERVAL_MS)
}

void refresh()
onBeforeUnmount(() => {
  stopped = true
  clearTimeout(pollTimer)
})
</script>

<style scoped>
.pause-notice { display: flex; gap: .75rem; padding: .9rem 1.25rem; border-top: 1px solid var(--border); background: #fff8e6; color: #6b4e00; font-size: .83rem; line-height: 1.6; text-align: left; }
.pause-notice p { margin: 0; overflow-wrap: anywhere; }
.pause-notice .pause-title { font-weight: 650; }
.pause-notice .pause-reason { font-size: .79rem; }
</style>
