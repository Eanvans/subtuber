/** 转录失败的原因；旧记录可能带着整页 HTML，只取前面的说明 */
export function transcriptionError(task) {
  const text = (task?.last_error || '').split('<')[0].replace(/\s+/g, ' ').replace(/[:：\s]+$/, '').trim()
  return text.length > 160 ? `${text.slice(0, 160)}…` : text
}

const ASSIST_LABELS = {
  queued: '桌面端排队中',
  downloading: '桌面端下载中',
  transcribing: '桌面端转录中',
  uploading: '桌面端上传中',
  paused: '桌面端已暂停'
}

/** 转录任务在界面上的状态文字和图标 */
export function describeTranscription(task) {
  if (!task) return { state: 'none', label: '未转录', icon: 'bi-dash' }
  if (task.status === 'succeeded') return { state: 'done', label: '已转录', icon: 'bi-check2' }
  if (task.status === 'failed') return { state: 'failed', label: '转录失败', icon: 'bi-exclamation-circle' }
  if (task.status === 'processing') return { state: 'pending', label: `转录中 ${Math.floor((task.progress || 0) * 100)}%`, icon: 'bi-arrow-repeat' }
  if (task.status === 'awaiting_upload') return { state: 'pending', label: ASSIST_LABELS[task.assist?.state] || '等待桌面端', icon: 'bi-pc-display' }
  return { state: 'pending', label: '等待转录', icon: 'bi-clock' }
}
