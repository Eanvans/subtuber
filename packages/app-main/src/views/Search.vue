<template>
  <main class="workspace-width workspace-page">
    <header class="page-header">
      <div>
        <h1>内容搜索</h1>
        <p>搜索主播在直播里说过的话，直接跳到那一刻。</p>
      </div>
    </header>

    <form class="surface search-form" role="search" @submit.prevent="submit">
      <input v-model="text" type="search" class="input" maxlength="200" placeholder="例如：lumi 对 GTA 的看法、AI 绘画、最近的赞助" aria-label="搜索内容" />
      <select v-model="streamerId" class="input" aria-label="主播" @change="text.trim() && submit()">
        <option value="">全部主播</option>
        <option v-for="streamer in streamers" :key="streamer.id" :value="streamer.id">{{ streamer.name || streamer.id }}</option>
      </select>
      <button type="submit" class="btn btn-primary" :disabled="!text.trim()">搜索</button>
    </form>

    <div v-if="!currentUser" class="surface search-state">
      <p>登录后可以搜索转录内容。</p>
      <button type="button" class="btn btn-primary btn-sm" @click="$emit('request-login')">登录</button>
    </div>
    <div v-else-if="loading" class="surface search-state" role="status">正在搜索…</div>
    <div v-else-if="error" class="surface search-state" role="alert">
      <p>{{ error }}</p>
      <button type="button" class="btn btn-outline btn-sm" @click="search">重试</button>
    </div>
    <template v-else-if="result">
      <p v-if="result.streamers.length" class="search-notice">只搜索主播 <strong>{{ result.streamers.join('、') }}</strong> 的直播。</p>
      <p v-if="!result.semantic" class="search-notice">语义匹配暂不可用，目前只按关键词匹配。可以试试主播实际会说的词或语言。</p>
      <div v-if="!result.items.length" class="surface search-state" role="status">没有找到相关内容，换个说法试试。</div>
      <section v-else-if="answer" class="surface search-answer" aria-labelledby="search-answer-title">
        <h2 id="search-answer-title">
          <i class="bi bi-robot" aria-hidden="true"></i> AI 结论
          <span v-if="answer.verdict" class="answer-verdict" :data-verdict="answer.verdict">{{ VERDICTS[answer.verdict] }}</span>
        </h2>
        <div role="status">
          <p v-if="answer.state === 'loading'" class="answer-note">正在阅读最靠前的片段，判断哪些真正回答了问题…</p>
          <template v-else-if="answer.state === 'done'">
            <p class="answer-text"><template v-for="(part, i) in answer.parts" :key="i"><button v-if="part.ref" type="button" class="answer-ref" :aria-label="`查看片段 ${part.ref}`" @click="showResult(part.ref)">{{ part.ref }}</button><template v-else>{{ part.text }}</template></template></p>
            <p v-if="answer.verdict !== 'not_found'" class="answer-note">由 AI 根据转录生成，可能理解有误，请以原话为准。</p>
          </template>
          <p v-else class="answer-note">{{ answer.message }}，不影响下面的搜索结果。</p>
        </div>
        <button v-if="answer.retry" type="button" class="result-toggle" @click="loadAnswer">重新生成</button>
      </section>
      <template v-for="group in groups" :key="group.key">
        <button v-if="group.collapsible" type="button" class="result-toggle search-others" :aria-expanded="showOthers" @click="showOthers = !showOthers">{{ showOthers ? '收起' : '展开' }}{{ group.title }}</button>
        <p v-else class="search-count">{{ group.title }}</p>
        <ol v-if="!group.collapsible || showOthers" class="search-results">
          <li v-for="item in group.items" :id="item.ref ? `search-result-${item.ref}` : undefined" :key="item.key" class="surface search-result">
            <header>
              <div>
                <h2>
                  <RouterLink :to="{ name: 'recording', params: { video_id: item.video_id }, query: { platform: item.platform, streamer_id: item.streamer_id } }">{{ item.title || `视频 ${item.video_id}` }}</RouterLink>
                </h2>
                <p class="result-meta">
                  <span>{{ item.streamer_name || item.streamer_id }}</span>
                  <span class="platform-label" :data-platform="formatPlatformName(item.platform)">{{ formatPlatformName(item.platform) }}</span>
                  <time v-if="item.streamed_at" :datetime="item.streamed_at">{{ formatCreatedAt(item.streamed_at) }}</time>
                </p>
              </div>
              <a :href="videoTimeUrl(item.platform, item.video_id, item.match_ms)" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">
                <i class="bi bi-play-fill" aria-hidden="true"></i> 从 {{ formatClock(item.match_ms / 1000) }} 播放
              </a>
            </header>
            <p v-if="item.ref" class="result-judgement">
              <span class="answer-ref">{{ item.ref }}</span>
              <strong>{{ item.relevance === 2 ? '直接谈到' : '只是提到' }}</strong>
              <span>{{ item.reason }}</span>
            </p>
            <div v-if="item.topic_title || item.topic_summary" class="result-topic">
              <h3 v-if="item.topic_title">{{ item.topic_title }}</h3>
              <p v-if="item.topic_summary">{{ item.topic_summary }}</p>
            </div>
            <ol class="result-lines">
              <li v-for="line in item.expanded ? item.lines : item.preview" :key="line.start_ms" :class="{ cited: item.expanded && item.cited?.includes(line.start_ms) }">
                <a :href="videoTimeUrl(item.platform, item.video_id, line.start_ms)" target="_blank" rel="noopener noreferrer" :aria-label="`跳转到视频 ${formatClock(line.start_ms / 1000)}`">{{ formatClock(line.start_ms / 1000) }}</a>
                <span><template v-for="(part, i) in highlightTerms(line.text, result.terms)" :key="i"><mark v-if="part.match">{{ part.text }}</mark><template v-else>{{ part.text }}</template></template></span>
              </li>
            </ol>
            <button v-if="item.lines.length > item.preview.length" type="button" class="result-toggle" :aria-expanded="item.expanded" @click="item.expanded = !item.expanded">
              {{ item.expanded ? '收起' : `展开整段（${item.lines.length} 句）` }}
            </button>
          </li>
        </ol>
      </template>
    </template>
  </main>
</template>

<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { answerSearch, getStreamers, searchTranscripts } from '../api/streamers'
import { useAuth } from '../composables/useAuth'
import { formatCreatedAt } from '../utils/dateFormat'
import { formatClock } from '../utils/duration'
import { highlightTerms } from '../utils/highlight'
import { formatPlatformName, videoTimeUrl } from '../utils/platform'
import { answerParts, groupResults, mergeJudgement, resultKey } from '../utils/searchAnswer'

const PREVIEW_LINES = 6
const VERDICTS = { answered: '找到回答', mentioned: '只有相关提及', not_found: '没有找到' }
const emit = defineEmits(['request-login'])
const route = useRoute()
const router = useRouter()
const { currentUser } = useAuth()
const text = ref('')
const streamerId = ref('')
const streamers = ref([])
const loading = ref(false)
const error = ref('')
const result = ref(null)
const answer = ref(null) // AI 结论；null 表示不显示
const showOthers = ref(false)
let controller = null

// AI 判断完成后，相关的片段排在前面，其余收起
const groups = computed(() => {
  const items = result.value?.items || []
  const { related, others } = groupResults(items)
  if (!items.length) return []
  if (!related.length) return [{ key: 'all', title: `${answer.value?.verdict === 'not_found' ? '用词相近' : '最相关'}的 ${items.length} 个片段`, items }]
  return [
    { key: 'related', title: `相关片段（${related.length}）`, items: related },
    ...(others.length ? [{ key: 'others', title: `其他搜索结果（${others.length}）`, items: others, collapsible: true }] : [])
  ]
})

// 主播筛选只是辅助，加载失败时仍可搜索全部主播。
getStreamers().then(list => { streamers.value = list }).catch(() => {})

function submit() {
  const q = text.value.trim()
  if (!q) return
  if (!currentUser.value) emit('request-login') // 条件会写进网址，登录后自动开始搜索
  const query = streamerId.value ? { q, streamer: streamerId.value } : { q }
  if (route.query.q === q && (route.query.streamer || '') === streamerId.value) void search()
  else void router.push({ name: 'search', query })
}

// 从最匹配的一句的前一句开始预览
function previewLines(item) {
  const match = item.lines.findIndex(line => line.start_ms >= item.match_ms)
  const from = Math.max(0, Math.min(match - 1, item.lines.length - PREVIEW_LINES))
  return item.lines.slice(from, from + PREVIEW_LINES)
}

const toItem = item => ({ ...item, key: resultKey(item), preview: previewLines(item), expanded: false })
const searchParams = () => ({ q: String(route.query.q || '').trim(), streamerId: String(route.query.streamer || '') })

function showResult(number) {
  document.getElementById(`search-result-${number}`)?.scrollIntoView({ block: 'start' })
}

// 结论要等几秒，所以先显示搜索结果，再单独请求。
async function loadAnswer() {
  const current = controller
  answer.value = { state: 'loading' }
  try {
    const data = await answerSearch(searchParams(), { signal: current.signal })
    if (current !== controller) return
    result.value.items = mergeJudgement(result.value.items, data.items, toItem)
    answer.value = { state: 'done', verdict: data.verdict, parts: answerParts(data.answer) }
  } catch (cause) {
    if (current !== controller || cause.name === 'AbortError') return
    // 服务器没有配置大模型时，不显示这一栏
    answer.value = cause.code === 'ANSWER_DISABLED' ? null
      : { state: 'failed', message: cause.message, retry: cause.code !== 'ANSWER_LIMIT' }
  }
}

async function search() {
  controller?.abort()
  const params = searchParams()
  result.value = null
  answer.value = null
  showOthers.value = false
  error.value = ''
  loading.value = false
  if (!params.q || !currentUser.value) return
  const current = controller = new AbortController()
  loading.value = true
  try {
    const data = await searchTranscripts(params, { signal: current.signal })
    if (current !== controller) return
    result.value = {
      semantic: data.semantic,
      terms: data.terms || [],
      streamers: data.streamers || [],
      items: (data.items || []).map(toItem)
    }
    if (result.value.items.length) void loadAnswer()
  } catch (cause) {
    if (current !== controller || cause.name === 'AbortError') return
    if (cause.status === 401) emit('request-login')
    error.value = cause.status === 401 ? '登录已过期，请重新登录。' : cause.message
  } finally {
    if (current === controller) loading.value = false
  }
}

// 搜索条件保存在网址里，前进、后退和分享链接都能还原结果。
watch(() => [route.name, route.query.q, route.query.streamer, currentUser.value], () => {
  if (route.name !== 'search') return
  text.value = String(route.query.q || '')
  streamerId.value = String(route.query.streamer || '')
  void search()
}, { immediate: true })
onBeforeUnmount(() => {
  controller?.abort()
  controller = null
})
</script>

<style scoped>
.search-form { display: grid; grid-template-columns: minmax(0, 1fr) minmax(9rem, 14rem) auto; gap: .75rem; margin-bottom: 1.25rem; padding: 1rem; }
.search-form .input { font-size: .93rem; }
.search-state { padding: 2.8rem 1rem; color: var(--muted-2); font-size: .9rem; text-align: center; }
.search-state p { margin: 0 0 .8rem; }
.search-notice, .search-count { margin: 0 0 .85rem; color: var(--muted-2); font-size: .85rem; line-height: 1.6; }
.search-answer { margin-bottom: 1.25rem; padding: 1.1rem 1.25rem; }
.search-answer h2 { display: flex; align-items: center; flex-wrap: wrap; gap: .5rem; margin: 0; font-size: 1rem; line-height: 1.45; }
.search-answer h2 i { color: var(--accent); }
.answer-verdict { border-radius: 5px; padding: .17rem .42rem; background: #edf0f6; color: #495873; font-size: .75rem; font-weight: 650; }
.answer-verdict[data-verdict="answered"] { background: #e5f6ef; color: #13634e; }
.answer-text { margin: .65rem 0 0; font-size: .95rem; line-height: 1.8; overflow-wrap: anywhere; }
.answer-note { margin: .5rem 0 0; color: var(--muted-2); font-size: .82rem; line-height: 1.6; }
.answer-ref { display: inline-flex; align-items: center; justify-content: center; min-width: 1.4rem; height: 1.4rem; margin: 0 .15rem; padding: 0 .3rem; border: 0; border-radius: 5px; background: var(--accent-soft); color: var(--accent); font-size: .76rem; font-weight: 650; line-height: 1; }
button.answer-ref { cursor: pointer; }
button.answer-ref:hover { background: var(--accent); color: #fff; }
.result-judgement { display: flex; align-items: baseline; flex-wrap: wrap; gap: .25rem .5rem; margin: .85rem 0 0; font-size: .88rem; line-height: 1.6; }
.result-judgement .answer-ref { margin: 0; }
.search-others { display: block; margin: 1.25rem 0 .85rem; }
.search-results, .result-lines { margin: 0; padding: 0; list-style: none; }
.search-results { display: grid; gap: 1rem; }
.search-result { padding: 1.1rem 1.25rem; scroll-margin-top: calc(var(--topbar-height) + 1rem); }
.search-result header { display: flex; align-items: flex-start; justify-content: space-between; flex-wrap: wrap; gap: .75rem; }
.search-result header > div { flex: 1 1 18rem; min-width: 0; }
.search-result h2 { margin: 0; font-size: 1rem; line-height: 1.45; overflow-wrap: anywhere; }
.search-result h2 a { color: var(--text); text-decoration: none; }
.search-result h2 a:hover { color: var(--accent); text-decoration: underline; }
.result-meta { display: flex; align-items: center; flex-wrap: wrap; gap: .6rem; margin: .4rem 0 0; color: var(--muted-2); font-size: .82rem; }
.result-topic { margin-top: .85rem; padding: .7rem .85rem; border-left: 3px solid var(--accent); border-radius: 4px; background: var(--bg); }
.result-topic h3 { margin: 0; font-size: .92rem; line-height: 1.5; }
.result-topic p { margin: .25rem 0 0; color: var(--muted-2); font-size: .86rem; line-height: 1.6; }
.result-lines { margin-top: .85rem; }
.result-lines li { display: grid; grid-template-columns: 4.6rem minmax(0, 1fr); gap: .75rem; padding: .25rem 0; font-size: .9rem; line-height: 1.65; }
.result-lines .cited { border-radius: 4px; background: var(--accent-soft); }
.result-lines a { font-size: .79rem; font-variant-numeric: tabular-nums; line-height: 1.88; text-decoration: none; }
.result-lines a:hover { text-decoration: underline; }
.result-lines span { overflow-wrap: anywhere; }
.result-lines mark { border-radius: 3px; background: #fdecb4; color: inherit; }
.result-toggle { margin-top: .5rem; padding: .25rem 0; border: 0; background: none; color: var(--accent); font-size: .82rem; cursor: pointer; }
@media (max-width: 640px) {
  .search-form { grid-template-columns: minmax(0, 1fr) auto; }
  .search-form input { grid-column: 1 / -1; }
}
</style>
