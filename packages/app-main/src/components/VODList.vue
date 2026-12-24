<template>
  <div class="vod-list">
    <div class="vod-row vod-labels" aria-hidden="true">
      <span>直播标题</span><span>平台</span><span>直播时间</span><span>时长</span><span>转录</span><span></span>
    </div>
    <RouterLink
      v-for="vod in vods"
      :key="vod.video_id"
      :to="{ name: 'recording', params: { video_id: vod.video_id }, query: { platform: vod.platform || 'twitch', streamer_id: streamerId }, state: { recordingTitle: vod.title || '' } }"
      class="vod-row vod-link"
    >
      <span class="vod-title">{{ vod.title || '未命名直播' }}</span>
      <span class="platform-label" :data-platform="formatPlatformName(vod.platform || 'twitch')">{{ formatPlatformName(vod.platform || 'twitch') }}</span>
      <time v-if="vod.streamed_at || vod.created_at" :datetime="vod.streamed_at || vod.created_at">{{ formatCreatedAt(vod.streamed_at || vod.created_at) }}</time>
      <span v-else>—</span>
      <span class="vod-duration">{{ formatDuration(vod.duration || vod.duration_seconds) }}</span>
      <span class="vod-transcription" :data-state="describeTranscription(vod.transcription, vod.platform).state">
        <i class="bi" :class="describeTranscription(vod.transcription, vod.platform).icon" aria-hidden="true"></i>
        {{ describeTranscription(vod.transcription, vod.platform).label }}
      </span>
      <span class="vod-arrow" aria-hidden="true">→</span>
    </RouterLink>
  </div>
</template>

<script setup>
import { formatPlatformName } from '../utils/platform'
import { formatCreatedAt } from '../utils/dateFormat'
import { formatClock, parseDuration } from '../utils/duration'
import { describeTranscription } from '../utils/transcription'

defineProps({
  vods: { type: Array, required: true },
  streamerId: { type: String, required: true }
})

function formatDuration(duration) {
  const seconds = parseDuration(duration)
  return seconds ? formatClock(seconds) : '—'
}
</script>

<style scoped>
.vod-list { border-bottom: 1px solid var(--border); }
.vod-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 5.5rem 10rem 4rem 6.2rem 1rem;
  align-items: center;
  gap: .75rem;
  padding: .85rem 1.25rem;
  border-top: 1px solid var(--border);
  color: var(--muted-2);
  font-size: .79rem;
  text-decoration: none;
}

.vod-labels { background: #fafbfe; font-weight: 650; padding-block: .62rem; }
.vod-link:hover { background: #f6f7ff; }
.vod-link:focus-visible { outline-offset: -2px; }
.vod-title { color: var(--text); font-size: .88rem; font-weight: 650; overflow-wrap: anywhere; }
.vod-duration, time { font-variant-numeric: tabular-nums; }
.vod-transcription { white-space: nowrap; }
.vod-transcription[data-state="done"] { color: #087661; }
.vod-transcription[data-state="pending"] { color: var(--accent); }
.vod-transcription[data-state="failed"] { color: #a13027; }
.vod-arrow { color: var(--accent); font-size: 1rem; }
@media (max-width: 1000px) {
  .vod-labels { display: none; }
  .vod-row { grid-template-columns: max-content max-content max-content minmax(0, 1fr) auto; gap: .35rem .65rem; }
  .vod-title { grid-column: 1 / 5; grid-row: 1; }
  .vod-arrow { grid-column: 5; grid-row: 1 / 3; }
}
@media (max-width: 400px) {
  .vod-row { grid-template-columns: max-content minmax(0, 1fr) auto; padding-inline: .8rem; font-size: .72rem; gap: .35rem; }
  .vod-title { grid-column: 1 / 3; }
  .vod-duration { grid-column: 1; }
  .vod-arrow { grid-column: 3; grid-row: 1 / 4; }
}
</style>
