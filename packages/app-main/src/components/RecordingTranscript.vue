<template>
  <section class="surface transcript" aria-labelledby="transcript-title" :aria-busy="loading">
    <header class="transcript-header">
      <div>
        <h2 id="transcript-title">直播转录</h2>
        <p v-if="lines.length">共 {{ lines.length.toLocaleString() }} 句，点击时间可跳转到原视频对应位置。</p>
        <p v-else>整场直播的语音转录文本。</p>
      </div>
      <a v-if="lines.length" :href="srtUrl" class="btn btn-outline btn-sm"><i class="bi bi-download" aria-hidden="true"></i> 下载 SRT</a>
    </header>

    <TranscriptionPauseNotice v-if="!loading && task?.status !== 'succeeded'" />
    <div v-if="loading" class="transcript-state" role="status">正在加载转录…</div>
    <div v-else-if="error" class="transcript-state" role="status">
      <p>{{ error }}</p>
      <button type="button" class="btn btn-outline btn-sm" @click="load()">重新加载</button>
    </div>
    <div v-else-if="!task || task.status === 'failed'" class="transcript-state">
      <p>{{ task ? '这场直播转录失败。' : '这场直播还没有转录。' }}</p>
      <p v-if="transcriptionError(task)" class="failure-reason">原因：{{ transcriptionError(task) }}</p>
      <button v-if="streamerId" type="button" class="btn btn-outline btn-sm" :disabled="requesting" @click="requestTranscription">
        {{ requesting ? '正在提交…' : !currentUser ? '登录后转录' : task ? '重新转录' : '转录这场直播' }}
      </button>
      <p v-if="requestError" class="request-error" role="alert">{{ requestError }}</p>
    </div>
    <div v-else-if="task.status === 'awaiting_upload'" class="transcript-state" role="status">
      <p>{{ status.label }}</p>
      <progress v-if="task.assist?.progress" :value="task.assist.progress" max="1" aria-label="桌面端处理进度"></progress>
      <p class="hint">服务器暂时无法处理这场录像。登录后打开 SubTuber 网页和桌面端 SubTuber Downloader，就会自动下载并上传，不需要操作。</p>
    </div>
    <div v-else-if="task.status !== 'succeeded'" class="transcript-state" role="status">
      <p>{{ status.label }}<template v-if="task.total_segments">，已完成 {{ task.completed_segments }} / {{ task.total_segments }} 段</template></p>
      <progress :value="task.progress" max="1" aria-label="转录进度"></progress>
      <p class="hint">完成后会自动显示在这里。</p>
    </div>
    <div v-else-if="!currentUser" class="transcript-state">
      <p>登录后查看完整转录文本。</p>
      <button type="button" class="btn btn-primary btn-sm" @click="$emit('request-login')">登录</button>
    </div>
    <div v-else-if="!lines.length" class="transcript-state">这场直播没有识别到语音内容。</div>
    <template v-else>
      <div class="transcript-search">
        <input v-model.trim="keyword" type="search" class="input" placeholder="搜索转录内容" aria-label="搜索转录内容" />
        <span role="status">{{ keyword ? `${visibleLines.length.toLocaleString()} 句匹配` : '' }}</span>
      </div>
      <p v-if="!visibleLines.length" class="transcript-state">没有找到“{{ keyword }}”</p>
      <ol v-else class="transcript-lines" tabindex="0" aria-label="转录文本">
        <li v-for="line in visibleLines" :key="line.index">
          <a v-if="videoUrl" :href="timeLink(line.start_ms)" target="_blank" rel="noopener noreferrer" :aria-label="`跳转到视频 ${line.time}`">{{ line.time }}</a>
          <span v-else class="line-time">{{ line.time }}</span>
          <span class="line-text"><template v-for="(part, i) in highlight(line.text)" :key="i"><mark v-if="part.match">{{ part.text }}</mark><template v-else>{{ part.text }}</template></template></span>
        </li>
      </ol>
    </template>
  </section>
</template>

<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { addStreamerRecording, getRecordingTranscript, getRecordingTranscription, recordingTranscriptSrtUrl } from '../api/streamers'
import { useAuth } from '../composables/useAuth'
import { formatClock } from '../utils/duration'
import { describeTranscription, transcriptionError } from '../utils/transcription'
import TranscriptionPauseNotice from './TranscriptionPauseNotice.vue'

const POLL_INTERVAL_MS = 15_000
const props = defineProps({
  videoId: { type: String, required: true },
  platform: { type: String, required: true }, // twitch | youtube
  videoUrl: { type: String, default: '' },
  streamerId: { type: String, default: '' }
})
const emit = defineEmits(['request-login', 'loaded'])
const { currentUser } = useAuth()
const task = ref(null)
const lines = ref([])
const loading = ref(true)
const error = ref('')
const keyword = ref('')
const requesting = ref(false)
const requestError = ref('')
let requestVersion = 0
let pollTimer = 0

const status = computed(() => describeTranscription(task.value))
const srtUrl = computed(() => recordingTranscriptSrtUrl(props.videoId, props.platform))
const visibleLines = computed(() => {
  const needle = keyword.value.toLowerCase()
  return needle ? lines.value.filter(line => line.text.toLowerCase().includes(needle)) : lines.value
})

function timeLink(startMs) {
  const seconds = Math.floor(startMs / 1000)
  const url = new URL(props.videoUrl)
  url.searchParams.set('t', props.platform === 'twitch'
    ? `${Math.floor(seconds / 3600)}h${Math.floor(seconds % 3600 / 60)}m${seconds % 60}s`
    : `${seconds}s`)
  return url.href
}

function highlight(text) {
  const needle = keyword.value.toLowerCase()
  if (!needle) return [{ text }]
  const parts = []
  const lower = text.toLowerCase()
  let from = 0
  for (let at = lower.indexOf(needle); at >= 0; at = lower.indexOf(needle, from)) {
    if (at > from) parts.push({ text: text.slice(from, at) })
    from = at + needle.length
    parts.push({ text: text.slice(at, from), match: true })
  }
  if (from < text.length) parts.push({ text: text.slice(from) })
  return parts
}

async function load({ quiet = false } = {}) {
  const version = ++requestVersion
  clearTimeout(pollTimer)
  if (!quiet) loading.value = true
  error.value = ''
  try {
    const next = await getRecordingTranscription(props.videoId, props.platform)
    if (version !== requestVersion) return
    let nextLines = []
    if (next?.status === 'succeeded' && currentUser.value) {
      nextLines = await getRecordingTranscript(props.videoId, props.platform)
      if (version !== requestVersion) return
    }
    task.value = next
    lines.value = nextLines.map((line, index) => ({ ...line, index, time: formatClock(line.start_ms / 1000) }))
    if (next) emit('loaded', next)
  } catch (cause) {
    if (version !== requestVersion) return
    if (cause.status === 401) emit('request-login')
    // A failed background refresh keeps what is on screen and tries again.
    if (!quiet) error.value = cause.status === 401 ? '登录已过期，请重新登录。' : '转录加载失败，请重试。'
  } finally {
    if (version === requestVersion) {
      loading.value = false
      if (['queued', 'processing', 'awaiting_upload'].includes(task.value?.status)) {
        pollTimer = setTimeout(() => load({ quiet: true }), POLL_INTERVAL_MS)
      }
    }
  }
}

async function requestTranscription() {
  if (!currentUser.value) {
    emit('request-login')
    return
  }
  requesting.value = true
  requestError.value = ''
  try {
    await addStreamerRecording(props.streamerId, props.videoUrl)
    await load({ quiet: true })
  } catch (cause) {
    if (cause.status === 401) emit('request-login')
    else requestError.value = cause.message || '提交失败，请稍后重试。'
  } finally {
    requesting.value = false
  }
}

watch(currentUser, () => {
  lines.value = []
  void load()
}, { immediate: true })
onBeforeUnmount(() => {
  requestVersion += 1
  clearTimeout(pollTimer)
})
</script>

<style scoped>
.transcript { margin-top: 1.25rem; }
.transcript-header { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: .7rem; padding: 1.15rem 1.25rem; }
.transcript-header h2 { margin: 0; font-size: 1.2rem; }
.transcript-header p { margin: .35rem 0 0; color: var(--muted-2); font-size: .83rem; }
.transcript-state { margin: 0; padding: 2.8rem 1rem; border-top: 1px solid var(--border); color: var(--muted-2); font-size: .86rem; text-align: center; }
.transcript-state p { margin: 0 0 .65rem; }
.transcript-state .hint { margin: .65rem 0 0; font-size: .79rem; }
.transcript-state .failure-reason { font-size: .79rem; overflow-wrap: anywhere; }
.transcript-state .request-error { margin: .65rem 0 0; color: #a82632; }
.transcript-state progress { width: min(320px, 100%); accent-color: var(--accent); }
.transcript-search { display: flex; align-items: center; gap: .75rem; padding: 0 1.25rem 1rem; }
.transcript-search .input { max-width: 340px; padding: .5rem .75rem; font-size: .86rem; }
.transcript-search span { flex-shrink: 0; color: var(--muted-2); font-size: .79rem; }
.transcript-lines { max-height: 65vh; margin: 0; padding: .5rem 0; overflow-y: auto; border-top: 1px solid var(--border); list-style: none; }
.transcript-lines li { display: grid; grid-template-columns: 4.6rem minmax(0, 1fr); gap: .75rem; padding: .38rem 1.25rem; font-size: .88rem; line-height: 1.65; content-visibility: auto; contain-intrinsic-size: auto 36px; }
.transcript-lines li:hover { background: #f6f7ff; }
.transcript-lines a, .line-time { font-size: .79rem; font-variant-numeric: tabular-nums; line-height: 1.84; text-decoration: none; }
.transcript-lines a:hover { text-decoration: underline; }
.line-text { overflow-wrap: anywhere; white-space: pre-line; }
.line-text mark { border-radius: 3px; background: #fdecb4; color: inherit; }
@media (max-width: 560px) {
  .transcript-lines li { padding-inline: .85rem; }
}
</style>
