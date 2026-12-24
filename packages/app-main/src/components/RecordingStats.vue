<template>
  <section class="surface stats-panel" aria-labelledby="stats-heading" :aria-busy="loading">
    <header class="stats-header">
      <div>
        <h2 id="stats-heading">记录概览</h2>
        <p>已保存的直播场次、时长和转录情况。</p>
      </div>
    </header>

    <div v-if="!stats" class="stats-state" role="status">
      <template v-if="error">
        <p>{{ error }}</p>
        <button type="button" class="btn btn-outline btn-sm" @click="load">重新加载</button>
      </template>
      <template v-else>正在加载记录概览…</template>
    </div>
    <template v-else>
      <dl class="stat-tiles">
        <div class="stat-tile">
          <dt>记录场次</dt>
          <dd>
            <strong>{{ stats.total_recordings.toLocaleString() }}<small>场</small></strong>
            <span>近 12 周 {{ recentCount }} 场</span>
          </dd>
        </div>
        <div class="stat-tile">
          <dt>最近一场</dt>
          <dd>
            <template v-if="latest">
              <strong><time :datetime="latest.streamed_at">{{ latestDate }}</time></strong>
              <RouterLink :to="latestLocation" class="latest-title" :title="latest.title">{{ latest.title || '未命名直播' }}</RouterLink>
            </template>
            <template v-else><strong>—</strong><span>还没有直播记录</span></template>
          </dd>
        </div>
        <div class="stat-tile">
          <dt>记录总时长</dt>
          <dd>
            <strong>{{ totalHours }}<small>小时</small></strong>
            <span v-if="stats.average_duration_seconds">平均每场 {{ formatHours(stats.average_duration_seconds) }}</span>
            <span v-else>暂无时长数据</span>
          </dd>
        </div>
        <div class="stat-tile">
          <dt>已转录</dt>
          <dd>
            <strong>{{ stats.transcribed_count.toLocaleString() }}<small>/ {{ stats.total_recordings.toLocaleString() }} 场</small></strong>
            <span class="coverage" aria-hidden="true"><span :style="{ width: `${coverage}%` }"></span></span>
            <span>{{ transcriptDetail }}</span>
          </dd>
        </div>
      </dl>

      <div class="weekly">
        <h3 id="weekly-heading">每周直播时长<small>近 12 周，单位：小时</small></h3>
        <div v-if="recentCount" class="weekly-chart"><canvas ref="canvas" aria-hidden="true"></canvas></div>
        <p v-else class="weekly-empty">近 12 周没有直播记录</p>
        <table v-if="recentCount" class="visually-hidden" aria-labelledby="weekly-heading">
          <thead><tr><th>周</th><th>时长</th><th>场次</th></tr></thead>
          <tbody>
            <tr v-for="week in stats.weeks" :key="week.week_start">
              <td>{{ weekRange(week.week_start) }}</td><td>{{ formatHours(week.duration_seconds) }}</td><td>{{ week.count }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </section>
</template>

<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { BarController, BarElement, CategoryScale, Chart, LinearScale, Tooltip } from 'chart.js'
import { getStreamerRecordingStats } from '../api/streamers'
import { formatHours } from '../utils/duration'

Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip)

const props = defineProps({ streamerId: { type: String, required: true } })
const stats = ref(null)
const latest = ref(null)
const loading = ref(false)
const error = ref('')
const canvas = ref(null)
let chart = null
let requestVersion = 0

const recentCount = computed(() => stats.value.weeks.reduce((sum, week) => sum + week.count, 0))
const totalHours = computed(() => {
  const hours = stats.value.total_duration_seconds / 3600
  return hours.toLocaleString(undefined, { maximumFractionDigits: hours < 100 ? 1 : 0 })
})
const coverage = computed(() => stats.value.total_recordings ? stats.value.transcribed_count / stats.value.total_recordings * 100 : 0)
const transcriptDetail = computed(() => {
  const { transcript_chars: chars, pending_count: pending, failed_count: failed } = stats.value
  const parts = []
  if (chars) parts.push(chars >= 10000 ? `共 ${(chars / 10000).toFixed(1)} 万字` : `共 ${chars.toLocaleString()} 字`)
  if (pending) parts.push(`${pending} 场处理中`)
  if (failed) parts.push(`${failed} 场失败`)
  return parts.join(' · ') || '暂无转录文本'
})
const latestDate = computed(() => {
  const date = new Date(latest.value.streamed_at)
  const sameYear = date.getFullYear() === new Date().getFullYear()
  return `${sameYear ? '' : `${date.getFullYear()}年`}${date.getMonth() + 1}月${date.getDate()}日`
})
const latestLocation = computed(() => ({
  name: 'recording',
  params: { video_id: latest.value.video_id },
  query: { platform: latest.value.platform, streamer_id: props.streamerId },
  state: { recordingTitle: latest.value.title || '' }
}))

// week_start is a plain date: build it from parts so no time zone shifts it.
function weekDates(value) {
  const [year, month, day] = value.split('-').map(Number)
  return [new Date(year, month - 1, day), new Date(year, month - 1, day + 6)]
}
const shortDate = date => `${date.getMonth() + 1}/${date.getDate()}`
const weekRange = value => weekDates(value).map(shortDate).join(' – ')

async function load() {
  const version = ++requestVersion
  loading.value = true
  error.value = ''
  try {
    const result = await getStreamerRecordingStats(props.streamerId)
    if (version !== requestVersion) return
    latest.value = result.latest
    stats.value = result.stats
  } catch {
    if (version === requestVersion) error.value = '记录概览加载失败，请重试。'
  } finally {
    if (version === requestVersion) loading.value = false
  }
}

function renderChart() {
  chart?.destroy()
  chart = null
  if (!canvas.value || !stats.value) return
  const weeks = stats.value.weeks
  chart = new Chart(canvas.value, {
    type: 'bar',
    data: {
      labels: weeks.map(week => shortDate(weekDates(week.week_start)[0])),
      datasets: [{
        data: weeks.map(week => week.duration_seconds / 3600),
        backgroundColor: '#4b4fcb',
        hoverBackgroundColor: '#3b3eae',
        borderRadius: 4,
        maxBarThickness: 24
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      scales: {
        x: { grid: { display: false }, border: { color: '#e1e6ef' }, ticks: { color: '#5c6b82', font: { size: 11 }, maxRotation: 0, autoSkipPadding: 12 } },
        y: { beginAtZero: true, border: { display: false }, grid: { color: '#e9edf5' }, ticks: { color: '#5c6b82', font: { size: 11 }, maxTicksLimit: 5 } }
      },
      plugins: {
        tooltip: {
          displayColors: false,
          callbacks: {
            title: ([item]) => weekRange(weeks[item.dataIndex].week_start),
            label: ({ dataIndex }) => `${formatHours(weeks[dataIndex].duration_seconds)} · ${weeks[dataIndex].count} 场`
          }
        }
      }
    }
  })
}

watch(() => props.streamerId, () => {
  stats.value = null
  latest.value = null
  void load()
}, { immediate: true })
watch([stats, canvas], renderChart, { flush: 'post' })
onBeforeUnmount(() => {
  requestVersion += 1
  chart?.destroy()
})
defineExpose({ reload: load })
</script>

<style scoped>
.stats-panel { margin-bottom: 1.25rem; }
.stats-header { padding: 1.15rem 1.25rem; }
.stats-header h2 { margin: 0; font-size: 1.2rem; }
.stats-header p { margin: .35rem 0 0; color: var(--muted-2); font-size: .83rem; }
.stats-state { padding: 3.25rem 1rem; border-top: 1px solid var(--border); text-align: center; color: var(--muted-2); font-size: .86rem; }
.stats-state p { margin: 0 0 .65rem; }
.stat-tiles { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 1px; margin: 0; border-block: 1px solid var(--border); background: var(--border); }
.stat-tile { min-width: 0; padding: 1rem 1.25rem; background: var(--card); }
.stat-tile dt { color: var(--muted-2); font-size: .79rem; font-weight: 650; }
.stat-tile dd { display: grid; gap: .4rem; margin: .4rem 0 0; color: var(--muted-2); font-size: .79rem; }
.stat-tile strong { color: var(--text); font-size: 1.6rem; font-weight: 700; line-height: 1.2; letter-spacing: -.025em; }
.stat-tile small { margin-left: .3rem; color: var(--muted-2); font-size: .82rem; font-weight: 550; letter-spacing: 0; }
.latest-title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-decoration: none; }
.latest-title:hover { text-decoration: underline; }
.coverage { height: 6px; overflow: hidden; border-radius: 3px; background: #dfe0f8; }
.coverage span { display: block; height: 100%; border-radius: 3px; background: var(--accent); }
.weekly { padding: 1rem 1.25rem 1.15rem; }
.weekly h3 { margin: 0 0 .8rem; font-size: .9rem; }
.weekly h3 small { margin-left: .5rem; color: var(--muted-2); font-size: .77rem; font-weight: 500; }
.weekly-chart { position: relative; height: 190px; }
.weekly-empty { margin: 0; padding: 1.5rem 0; color: var(--muted-2); font-size: .84rem; text-align: center; }
.visually-hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }

@media (max-width: 1000px) {
  .stat-tiles { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 400px) {
  .stat-tile { padding: .8rem; }
  .stat-tile strong { font-size: 1.3rem; }
}
</style>
