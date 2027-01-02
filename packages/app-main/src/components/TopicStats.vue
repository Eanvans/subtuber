<template>
  <section class="surface topic-stats" aria-labelledby="topic-stats-title">
    <header>
      <h2 id="topic-stats-title">话题统计</h2>
      <p>统计全部提到搜索词的话题，只包含已整理出话题的直播。</p>
    </header>
    <dl class="stat-tiles">
      <div class="stat-tile">
        <dt>相关话题</dt>
        <dd>
          <strong>{{ stats.topic_count.toLocaleString() }}<small>个</small></strong>
          <span>{{ mainDetail }}</span>
        </dd>
      </div>
      <div class="stat-tile">
        <dt>涉及直播</dt>
        <dd>
          <strong>{{ stats.recording_count.toLocaleString() }}<small>场</small></strong>
          <span>来自 {{ stats.streamer_count }} 位主播</span>
        </dd>
      </div>
      <div class="stat-tile">
        <dt>累计时长</dt>
        <dd>
          <strong>{{ duration.value }}<small>{{ duration.unit }}</small></strong>
          <span>平均每个话题 {{ formatHours(Math.max(60, stats.duration_seconds / stats.topic_count)) }}</span>
        </dd>
      </div>
      <div class="stat-tile">
        <dt>最近一场</dt>
        <dd>
          <template v-if="stats.latest">
            <strong><time :datetime="stats.latest.streamed_at">{{ latestDate }}</time></strong>
            <RouterLink :to="latestLocation" class="latest-title" :title="stats.latest.title">{{ stats.latest.title || '未命名直播' }}</RouterLink>
          </template>
          <template v-else><strong>—</strong><span>没有开播时间</span></template>
        </dd>
      </div>
    </dl>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import { formatHours } from '../utils/duration'

const props = defineProps({
  stats: { type: Object, required: true } // 搜索接口的 topic_stats
})

const mainDetail = computed(() => {
  const { topic_count: total, main_topic_count: main } = props.stats
  if (!main) return '以游戏内容、念弹幕、唱歌为主'
  return main === total ? '都是主播本人在聊' : `其中 ${main} 个是主播本人在聊`
})
const duration = computed(() => {
  const minutes = Math.max(1, Math.round(props.stats.duration_seconds / 60))
  return minutes < 60 ? { value: minutes, unit: '分钟' } : { value: (minutes / 60).toFixed(1), unit: '小时' }
})
const latestDate = computed(() => {
  const date = new Date(props.stats.latest.streamed_at)
  const sameYear = date.getFullYear() === new Date().getFullYear()
  return `${sameYear ? '' : `${date.getFullYear()}年`}${date.getMonth() + 1}月${date.getDate()}日`
})
const latestLocation = computed(() => ({
  name: 'recording',
  params: { video_id: props.stats.latest.video_id },
  query: { platform: props.stats.latest.platform, streamer_id: props.stats.latest.streamer_id }
}))
</script>

<style scoped>
.topic-stats { margin-bottom: 1.25rem; overflow: hidden; }
.topic-stats header { padding: 1.1rem 1.25rem; }
.topic-stats h2 { margin: 0; font-size: 1rem; line-height: 1.45; }
.topic-stats header p { margin: .3rem 0 0; color: var(--muted-2); font-size: .82rem; }
.stat-tiles { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 1px; margin: 0; border-top: 1px solid var(--border); background: var(--border); }
.stat-tile { min-width: 0; padding: 1rem 1.25rem; background: var(--card); }
.stat-tile dt { color: var(--muted-2); font-size: .79rem; font-weight: 650; }
.stat-tile dd { display: grid; gap: .4rem; margin: .4rem 0 0; color: var(--muted-2); font-size: .79rem; }
.stat-tile strong { color: var(--text); font-size: 1.6rem; font-weight: 700; line-height: 1.2; letter-spacing: -.025em; }
.stat-tile small { margin-left: .3rem; color: var(--muted-2); font-size: .82rem; font-weight: 550; letter-spacing: 0; }
.latest-title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
@media (max-width: 1000px) {
  .stat-tiles { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 400px) {
  .stat-tile { padding: .8rem; }
  .stat-tile strong { font-size: 1.3rem; }
}
</style>
