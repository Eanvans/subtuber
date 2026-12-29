<template>
  <dialog
    ref="dialog"
    class="workspace-dialog"
    aria-labelledby="add-recording-title"
    @click.self="closeDialog"
    @cancel="handleCancel"
    @close="$emit('close')"
  >
    <div class="workspace-dialog-content">
      <button type="button" class="workspace-dialog-close" aria-label="关闭添加录像" :disabled="submitting" @click="closeDialog">×</button>
      <header class="workspace-dialog-header">
        <h2 id="add-recording-title">添加直播录像</h2>
        <p>粘贴 {{ streamerName }} 的录像链接，系统会转录整场直播。只保存文本，不保存录像。</p>
      </header>

      <form novalidate :aria-busy="submitting" @submit.prevent="handleSubmit">
        <div class="workspace-dialog-field">
          <label for="recording-url">录像链接</label>
          <input
            id="recording-url"
            ref="linkInput"
            v-model.trim="recordingUrl"
            type="url"
            required
            autofocus
            autocomplete="off"
            autocapitalize="none"
            spellcheck="false"
            placeholder="https://www.twitch.tv/videos/123456789"
            :readonly="submitting"
            :aria-invalid="Boolean(error)"
            :aria-describedby="error ? 'recording-url-error' : 'recording-url-hint'"
            @input="error = ''"
          />
          <p v-if="error" id="recording-url-error" class="link-error" role="alert">{{ error }}</p>
          <p v-else id="recording-url-hint" class="link-hint">支持 Twitch 和 YouTube 录像。YouTube 需要由桌面端 SubTuber Downloader 下载。</p>
        </div>
        <footer class="workspace-dialog-actions">
          <button type="button" class="btn btn-outline" :disabled="submitting" @click="closeDialog">取消</button>
          <button type="submit" class="btn btn-primary" :disabled="submitting">{{ submitting ? '正在读取录像…' : '添加录像' }}</button>
        </footer>
      </form>
    </div>
  </dialog>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { addStreamerRecording } from '../api/streamers'
import { showNotification } from '../utils/notification'

const props = defineProps({
  streamerId: { type: String, required: true },
  streamerName: { type: String, required: true }
})
const emit = defineEmits(['close', 'added', 'request-login'])
const dialog = ref(null)
const linkInput = ref(null)
const recordingUrl = ref('')
const error = ref('')
const submitting = ref(false)

function closeDialog() {
  if (!submitting.value) dialog.value?.close()
}

function handleCancel(event) {
  if (submitting.value) event.preventDefault()
}

async function handleSubmit() {
  if (submitting.value) return
  if (!recordingUrl.value) {
    error.value = '请输入录像链接。'
    linkInput.value?.focus()
    return
  }
  submitting.value = true
  error.value = ''
  try {
    const result = await addStreamerRecording(props.streamerId, recordingUrl.value)
    showNotification(result.created ? '录像已加入转录队列' : '这场录像已在记录中')
    dialog.value?.close()
    emit('added')
  } catch (cause) {
    if (cause.status === 401) {
      dialog.value?.close()
      emit('request-login')
      return
    }
    error.value = cause.message || '添加录像失败，请稍后重试。'
  } finally {
    submitting.value = false
  }
}

onMounted(() => dialog.value?.showModal())
</script>

<style scoped>
.workspace-dialog-field input[aria-invalid="true"] { border-color: #ba3d41; }
.link-hint, .link-error { margin: 0; font-size: .8rem; line-height: 1.55; }
.link-hint { color: var(--muted-2); }
.link-error { color: #a82632; }
</style>
