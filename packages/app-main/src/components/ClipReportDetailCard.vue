<template>
  <article class="clip-detail-card">
    <div class="clip-timing">
      <span v-if="report.awaitingSummary" class="clip-locked"><i class="bi bi-hourglass-split" aria-hidden="true"></i> 热点待总结，总结完成后可解锁起止时间</span>
      <template v-else-if="report.locked">
        <span class="clip-locked"><i class="bi bi-lock" aria-hidden="true"></i> 起止时间和得分待解锁</span>
        <button type="button" class="btn btn-outline btn-sm" :disabled="unlockDisabled" @click="$emit('unlock')">
          {{ report.unlock_price_points > 0 ? `解锁片段 · ${report.unlock_price_points} 积分` : '积分解锁片段' }}
        </button>
      </template>
      <template v-else>
        <ul v-if="windowEntries.length" class="clip-windows">
          <li v-for="entry in windowEntries" :key="entry.key">
            <div class="clip-window-row">
              <a
                v-if="entry.href"
                :href="entry.href"
                target="_blank"
                rel="noopener noreferrer"
                class="clip-window-link"
                :aria-label="`跳转到视频 ${entry.label}`"
              >
                {{ entry.label }}
              </a>
              <span v-else>{{ entry.label }}</span>
              <button
                v-if="entry.startSeconds !== null && entry.endSeconds !== null && timelineBaseUrl && timelinePlatform === 'Twitch'"
                type="button"
                class="clip-download-button"
                @click="$emit('download-vod', { url: timelineBaseUrl, start_seconds: entry.startSeconds, end_seconds: entry.endSeconds })"
              >
                <i class="bi bi-download" aria-hidden="true"></i>
                下载片段
              </button>
            </div>
          </li>
        </ul>
        <span v-else class="clip-locked">暂无起止时间</span>
        <span v-if="report.comments_score != null" class="clip-score">
          {{ report.highlight_count > 1 ? '最高互动得分' : '互动得分' }} <strong>{{ report.comments_score }}</strong>
        </span>
      </template>
    </div>
    <p class="clip-summary">{{ report.summary || '暂无片段摘要' }}</p>
    <ClipReportComments v-if="!report.awaitingSummary" :report-id="report.id" @request-login="$emit('request-login')" />
  </article>
</template>

<script setup>
import { computed } from 'vue'
import ClipReportComments from './ClipReportComments.vue'

const props = defineProps({
  report: { type: Object, required: true },
  unlockDisabled: Boolean,
  timelineBaseUrl: { type: String, default: '' },
  timelinePlatform: { type: String, default: '' }
})

defineEmits(['unlock', 'request-login', 'download-vod'])

function formatTime(value) {
  const seconds = Number(value)
  if (value == null || value === '' || !Number.isFinite(seconds) || seconds < 0) return ''
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const parts = hours ? [hours, minutes, Math.floor(seconds % 60)] : [minutes, Math.floor(seconds % 60)]
  return parts.map(part => String(part).padStart(2, '0')).join(':')
}

function formatTwitchOffset(seconds) {
  const total = Math.floor(seconds)
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const remainSeconds = total % 60
  return `${hours ? `${hours}h` : ''}${minutes ? `${minutes}m` : ''}${remainSeconds}s`
}

function buildTimelineLink(baseUrl, startSeconds, platformHint) {
  if (!baseUrl || !Number.isFinite(startSeconds) || startSeconds < 0) return ''
  try {
    const url = new URL(baseUrl)
    if (!['https:', 'http:'].includes(url.protocol)) return ''
    const platform = String(platformHint || '').toLowerCase()
    if (platform.includes('youtube')) {
      url.searchParams.set('t', `${Math.floor(startSeconds)}s`)
      return url.toString()
    }
    if (platform.includes('twitch')) {
      url.searchParams.set('t', formatTwitchOffset(startSeconds))
      return url.toString()
    }
    return url.toString()
  } catch {
    return ''
  }
}

const windowEntries = computed(() => props.report.windows.map((window, index) => {
  if (!window || typeof window !== 'object') return null
  if (window.time && typeof window.time === 'string') {
    return { key: `${index}-${window.time}`, label: window.time, href: '', startSeconds: null, endSeconds: null }
  }
  const start = formatTime(window.start_seconds)
  const end = formatTime(window.end_seconds)
  const label = start && end ? `${start} – ${end}` : start
  if (!label) return null
  const baseUrl = props.timelineBaseUrl || props.report.source_link || ''
  const platform = props.timelinePlatform || props.report.platform || ''
  const startSeconds = Number(window.start_seconds)
  return {
    key: `${index}-${label}`,
    label,
    href: buildTimelineLink(baseUrl, startSeconds, platform),
    startSeconds: Number.isFinite(startSeconds) ? startSeconds : null,
    endSeconds: Number.isFinite(Number(window.end_seconds)) ? Number(window.end_seconds) : null
  }
}).filter(Boolean))
</script>

<style scoped>
.clip-detail-card {
  display: grid;
  min-width: 0;
  gap: .75rem;
  padding: .95rem 1rem;
  border: 1px solid var(--border);
  border-radius: 9px;
  background: var(--card);
}
.clip-timing { display: grid; justify-items: start; gap: .35rem; }
.clip-timing .btn { text-align: left; }
.clip-windows { display: grid; gap: .35rem; margin: 0; padding: 0; list-style: none; color: var(--text); font-size: .88rem; font-variant-numeric: tabular-nums; font-weight: 700; }
.clip-window-row { display: flex; align-items: center; flex-wrap: wrap; gap: .65rem; }
.clip-window-link { color: inherit; text-decoration: underline; text-decoration-thickness: .08em; text-underline-offset: .15em; }
.clip-window-link:hover { color: var(--accent); }
.clip-download-button { display: inline-flex; align-items: center; gap: .35rem; padding: .25rem .5rem; border: 1px solid var(--border); border-radius: 6px; background: var(--surface, var(--card)); color: var(--muted); font: inherit; font-size: .74rem; font-weight: 650; cursor: pointer; }
.clip-download-button:hover { border-color: var(--accent); color: var(--accent); }
.clip-download-button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.clip-score, .clip-locked { color: var(--muted-2); font-size: .8rem; }
.clip-score { font-variant-numeric: tabular-nums; }
.clip-summary { margin: 0; color: var(--muted); font-size: .85rem; line-height: 1.65; white-space: pre-wrap; overflow-wrap: anywhere; }
</style>
