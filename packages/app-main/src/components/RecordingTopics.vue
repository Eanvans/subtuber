<template>
  <section v-if="currentUser && topics" class="surface topics" aria-labelledby="topics-title" :aria-busy="loading">
    <header class="topics-header">
      <div>
        <h2 id="topics-title">直播话题</h2>
        <p>由 AI 根据整场转录整理，点击时间可跳转到原视频对应位置。</p>
      </div>
      <span v-if="topics.length" class="topics-count">共 {{ topics.length }} 个话题</span>
    </header>

    <div v-if="loading" class="topics-state" role="status">正在加载话题…</div>
    <div v-else-if="error" class="topics-state" role="status">
      <p>话题加载失败，请重试。</p>
      <button type="button" class="btn btn-outline btn-sm" @click="load">重新加载</button>
    </div>
    <div v-else-if="!topics.length" class="topics-state">这场直播还没有整理出话题。</div>
    <template v-else>
      <label v-if="canFilter" class="topics-filter">
        <input v-model="showMinor" type="checkbox" />
        同时显示以游戏内容、念弹幕、唱歌为主的 {{ minorCount }} 个话题
      </label>
      <ol class="topics-list" tabindex="0" aria-label="话题列表">
        <li v-for="topic in visibleTopics" :key="topic.index">
          <a v-if="videoUrl" :href="videoTimeUrl(platform, videoId, topic.start_ms)" target="_blank" rel="noopener noreferrer" :aria-label="`跳转到视频 ${topic.time}`">{{ topic.time }}</a>
          <span v-else class="topic-time">{{ topic.time }}</span>
          <div>
            <h3>{{ topic.title }} <span v-if="topic.minor" class="topic-kind">{{ KINDS[topic.kind] || '其他' }}</span></h3>
            <p v-if="topic.summary">{{ topic.summary }}</p>
          </div>
        </li>
      </ol>
    </template>
  </section>
</template>

<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { getRecordingTopics } from '../api/streamers'
import { useAuth } from '../composables/useAuth'
import { formatClock } from '../utils/duration'
import { videoTimeUrl } from '../utils/platform'

const KINDS = { talk: '闲聊', gameplay: '游戏', reading: '念弹幕', music: '唱歌', noise: '杂音' }
const props = defineProps({
  videoId: { type: String, required: true },
  platform: { type: String, required: true }, // twitch | youtube
  videoUrl: { type: String, default: '' }
})
const { currentUser } = useAuth()
const topics = ref([]) // null 表示服务器没有启用，不显示这一栏
const loading = ref(false)
const error = ref(false)
const showMinor = ref(false)
let requestVersion = 0

const minorCount = computed(() => topics.value.filter(topic => topic.minor).length)
// 歌回等几乎全是这类内容的直播直接全部显示
const canFilter = computed(() => minorCount.value > 0 && minorCount.value < topics.value.length)
const visibleTopics = computed(() => canFilter.value && !showMinor.value ? topics.value.filter(topic => !topic.minor) : topics.value)

async function load() {
  const version = ++requestVersion
  topics.value = []
  error.value = false
  loading.value = true
  try {
    const next = await getRecordingTopics(props.videoId, props.platform)
    if (version !== requestVersion) return
    topics.value = next && next.map((topic, index) => ({
      ...topic, index, time: formatClock(topic.start_ms / 1000), minor: topic.value !== 'keep'
    }))
  } catch {
    if (version === requestVersion) error.value = true
  } finally {
    if (version === requestVersion) loading.value = false
  }
}

watch(currentUser, user => { if (user) void load() }, { immediate: true })
onBeforeUnmount(() => { requestVersion += 1 })
</script>

<style scoped>
.topics { margin-top: 1.25rem; }
.topics-header { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: .7rem; padding: 1.15rem 1.25rem; }
.topics-header h2 { margin: 0; font-size: 1.2rem; }
.topics-header p { margin: .35rem 0 0; color: var(--muted-2); font-size: .83rem; }
.topics-count { color: var(--muted-2); font-size: .8rem; white-space: nowrap; }
.topics-state { padding: 2.8rem 1rem; border-top: 1px solid var(--border); color: var(--muted-2); font-size: .86rem; text-align: center; }
.topics-state p { margin: 0 0 .65rem; }
.topics-filter { display: flex; align-items: center; gap: .5rem; padding: 0 1.25rem 1rem; color: var(--muted-2); font-size: .83rem; cursor: pointer; }
.topics-filter input { flex-shrink: 0; margin: 0; accent-color: var(--accent); }
.topics-list { max-height: 60vh; margin: 0; padding: .35rem 0; overflow-y: auto; border-top: 1px solid var(--border); list-style: none; }
.topics-list li { display: grid; grid-template-columns: 4.6rem minmax(0, 1fr); gap: .75rem; padding: .6rem 1.25rem; }
.topics-list li:hover { background: #f6f7ff; }
.topics-list a, .topic-time { font-size: .79rem; font-variant-numeric: tabular-nums; line-height: 1.84; text-decoration: none; }
.topics-list a:hover { text-decoration: underline; }
.topics-list h3 { margin: 0; font-size: .9rem; line-height: 1.6; overflow-wrap: anywhere; }
.topics-list p { margin: .15rem 0 0; color: var(--muted); font-size: .85rem; line-height: 1.65; overflow-wrap: anywhere; }
.topic-kind { display: inline-block; margin-left: .25rem; border-radius: 5px; padding: .05rem .4rem; background: #edf0f6; color: #495873; font-size: .72rem; font-weight: 650; }
@media (max-width: 560px) {
  .topics-list li { padding-inline: .85rem; }
}
</style>
