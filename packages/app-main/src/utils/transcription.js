/** 转录任务在界面上的状态文字和图标 */
export function describeTranscription(task) {
  if (!task) return { state: 'none', label: '未转录', icon: 'bi-dash' }
  if (task.status === 'succeeded') return { state: 'done', label: '已转录', icon: 'bi-check2' }
  if (task.status === 'failed') return { state: 'failed', label: '转录失败', icon: 'bi-exclamation-circle' }
  if (task.status === 'processing') return { state: 'pending', label: `转录中 ${Math.floor((task.progress || 0) * 100)}%`, icon: 'bi-arrow-repeat' }
  return { state: 'pending', label: '等待转录', icon: 'bi-clock' }
}
