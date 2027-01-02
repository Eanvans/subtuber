export async function getStreamers() {
  const res = await fetch('/api/streamers');
  if (!res.ok) throw new Error('/api/streamers fetch failed');
  const data = await res.json();
  return (data && data.streamers) ? data.streamers : [];
}

export async function getStreamerVODs(streamerId, options = {}) {
  if (!streamerId) throw new Error('streamerId required');

  const params = new URLSearchParams();
  if (options.limit !== undefined && options.limit !== null) {
    params.append('limit', String(options.limit));
  }
  if (options.offset !== undefined && options.offset !== null) {
    params.append('offset', String(options.offset));
  }

  const queryString = params.toString();
  const url = `/api/streamers/${encodeURIComponent(streamerId)}${queryString ? `?${queryString}` : ''}`;

  const res = await fetch(url);
  if (!res.ok) throw new Error(`/api/streamers/${streamerId} fetch failed`);
  const data = await res.json();
  const vods = Array.isArray(data) ? data : ((data && data.vods) ? data.vods : []);

  return {
    vods,
    streamer: data?.streamer ?? null,
    hasMore: typeof data?.has_more === 'boolean' ? data.has_more : null,
    nextOffset: typeof data?.next_offset === 'number' ? data.next_offset : null,
    total: typeof data?.total === 'number' ? data.total : null
  };
}

export async function getStreamerRecordingStats(streamerId) {
  const query = new URLSearchParams({ tz: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC' });
  return requestJson(`/api/streamers/${encodeURIComponent(streamerId)}/recording-stats?${query}`, {}, '记录概览加载失败');
}

export async function addStreamerRecording(streamerId, url) {
  return requestJson(`/api/streamers/${encodeURIComponent(streamerId)}/recordings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url })
  }, '添加录像失败，请稍后重试。');
}

// 需要桌面端协助下载的录像
export async function getAssistTasks() {
  const data = await requestJson('/api/assist/tasks', { cache: 'no-store' }, '协助任务加载失败');
  return data.tasks || [];
}

export async function claimAssistTask(taskId) {
  const data = await requestJson(`/api/assist/tasks/${encodeURIComponent(taskId)}/claim`, { method: 'POST' }, '领取协助任务失败');
  return data.job;
}

// 领取后没能交给桌面端：归还任务
export async function releaseAssistTask(job, reason) {
  return requestJson(`/api/assist/uploads/${encodeURIComponent(job.task_id)}/fail`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${job.token}` },
    body: JSON.stringify({ error: reason, permanent: false })
  }, '归还协助任务失败');
}

// 转录服务出错时整个队列会暂停：{ paused, reason, resume_at }
export async function getTranscriptionQueueStatus() {
  return requestJson('/api/transcriptions/status', {}, '转录队列状态加载失败');
}

// 没有转录任务时返回 null
export async function getRecordingTranscription(videoId, platform) {
  const query = new URLSearchParams({ platform });
  try {
    const data = await requestJson(`/api/recordings/${encodeURIComponent(videoId)}/transcription?${query}`, {}, '转录状态加载失败');
    return data.transcription;
  } catch (error) {
    if (error.status === 404) return null;
    throw error;
  }
}

export async function getRecordingTranscript(videoId, platform) {
  const query = new URLSearchParams({ platform });
  const data = await requestJson(`/api/recordings/${encodeURIComponent(videoId)}/transcript?${query}`, {}, '转录加载失败');
  return data.lines || [];
}

// AI 从整场转录里整理出的话题，按时间顺序，还没整理时为空数组；服务器没有启用搜索时返回 null
export async function getRecordingTopics(videoId, platform) {
  const query = new URLSearchParams({ platform });
  try {
    const data = await requestJson(`/api/recordings/${encodeURIComponent(videoId)}/topics?${query}`, {}, '话题加载失败');
    return data.topics;
  } catch (error) {
    if (error.status === 503) return null;
    throw error;
  }
}

// 按内容搜索所有转录：{ items, terms, semantic }，semantic 为 false 表示只用了关键词匹配
export async function searchTranscripts({ q, streamerId }, { signal } = {}) {
  const query = new URLSearchParams({ q });
  if (streamerId) query.append('streamer_id', streamerId);
  return requestJson(`/api/search/transcripts?${query}`, { signal }, '搜索失败，请稍后重试');
}

// 让 AI 判断哪些片段回答了问题并写出结论：{ verdict, answer, items }，answer 里的 [n] 对应 items 的 ref
export async function answerSearch({ q, streamerId }, { signal } = {}) {
  return requestJson('/api/search/answer', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ q, streamer_id: streamerId }),
    signal
  }, 'AI 结论暂时不可用');
}

export function recordingTranscriptSrtUrl(videoId, platform) {
  const query = new URLSearchParams({ platform, format: 'srt' });
  return `/api/recordings/${encodeURIComponent(videoId)}/transcript?${query}`;
}

export async function getTwitchStatus(streamerId) {
  if (!streamerId) {
    const res = await fetch('/api/twitch/status');
    if (!res.ok) throw new Error('/api/twitch/status fetch failed');
    const data = await res.json();
    return data || {};
  }
  
  const res = await fetch(`/api/twitch/status/${encodeURIComponent(streamerId)}`);
  if (!res.ok) throw new Error(`/api/twitch/status/${streamerId} fetch failed`);
  const data = await res.json();
  return data || {};
}

export async function getStreamingStatus(streamerId) {
  if (!streamerId) {
    throw new Error('/api/streaming/status fetch failed, no streamer id');
  }
  
  const res = await fetch(`/api/streaming/status/${encodeURIComponent(streamerId)}`);
  if (!res.ok) throw new Error(`/api/streaming/status/${streamerId} fetch failed`);
  const data = await res.json();
  return data || {};
}

export async function getAnalysis(videoId, windowsLen, thr, searchRange, options = {}) {
  if (!videoId) throw new Error('videoId required');
  
  const params = new URLSearchParams();
  if (windowsLen !== undefined) params.append('windows_len', String(windowsLen));
  if (thr !== undefined) params.append('thr', String(thr));
  if (searchRange !== undefined) params.append('search_range', String(searchRange));
  if (options.includeTimeSeries !== undefined) {
    params.append('include_time_series', String(Boolean(options.includeTimeSeries)));
  }
  if (options.timeSeriesOffset !== undefined && options.timeSeriesOffset !== null) {
    params.append('time_series_offset', String(options.timeSeriesOffset));
  }
  if (options.timeSeriesLimit !== undefined && options.timeSeriesLimit !== null) {
    params.append('time_series_limit', String(options.timeSeriesLimit));
  }
  
  const queryString = params.toString();
  const url = `/api/twitch/analysis/${encodeURIComponent(videoId)}${queryString ? '?' + queryString : ''}`;
  
  const res = await fetch(url);
  if (!res.ok) {
    const error = new Error(`/api/twitch/analysis/${videoId} fetch failed`);
    error.status = res.status;
    throw error;
  }
  const data = await res.json();
  return data || null;
}

export async function getRecordingClipReports(videoId, platform) {
  if (!videoId) throw new Error('videoId required');
  const query = new URLSearchParams({ platform });
  return requestJson(`/api/recordings/${encodeURIComponent(videoId)}/clip-reports?${query}`, {}, '回放片段报告加载失败');
}

export async function subscribeStreamer(streamerData, { signal } = {}) {
  return requestJson('/api/streamers/subscribe', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(streamerData),
    signal
  }, '订阅主播失败');
}

// 订阅管理相关 API
export async function checkSubscription(streamerId) {
  if (!streamerId) throw new Error('streamerId required');
  const res = await fetch(`/api/user/subscriptions/check?streamer_id=${encodeURIComponent(streamerId)}`);
  if (!res.ok) throw new Error('Check subscription failed');
  const data = await res.json();
  return data.subscribed || false;
}

export async function subscribe(streamerId) {
  if (!streamerId) throw new Error('streamerId required');
  return requestJson('/api/user/subscriptions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ streamer_id: streamerId })
  }, '订阅主播失败');
}

export async function unsubscribe(streamerId) {
  if (!streamerId) throw new Error('streamerId required');
  const res = await fetch(`/api/user/subscriptions`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ streamer_id: streamerId })
  });
  if (!res.ok) throw new Error('Unsubscribe failed');
  return res.json();
}

async function requestJson(url, options = {}, defaultError = '请求失败') {
  const res = await fetch(url, options);
  if (!res.ok) {
    let message = defaultError;
    let code;
    try {
      const errorData = await res.json();
      message = errorData.message || errorData.error || message;
      code = errorData.code;
    } catch (e) {
      // ignore JSON parse errors and keep the default fallback
    }
    const error = new Error(message);
    error.status = res.status;
    error.code = code;
    throw error;
  }
  return res.headers.get('content-type')?.includes('application/json') ? res.json() : null;
}

export async function summarizeStreamer(streamerId, payload = {}) {
  if (!streamerId) throw new Error('streamerId required');
  return requestJson(`/api/streamers/${encodeURIComponent(streamerId)}/resummarize`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  }, '重新生成主播摘要失败');
}

export async function analyzeClipReport(payload = {}) {
  return requestJson('/api/clip-reports/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  }, '提交分析失败');
}

export async function getClipReportStatus(reportId) {
  if (!reportId) throw new Error('reportId required');
  return requestJson(`/api/clip-reports/${encodeURIComponent(reportId)}/status`, {
    method: 'GET'
  }, '查询分析状态失败');
}

export async function getClipReportsMarketplace(params = {}) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return;
    query.append(key, String(value));
  });
  const url = `/api/clip-reports/marketplace${query.toString() ? `?${query.toString()}` : ''}`;
  return requestJson(url, { method: 'GET' }, '获取市场报告失败');
}

export async function getClipReportDetail(reportId) {
  if (!reportId) throw new Error('reportId required');
  return requestJson(`/api/clip-reports/${encodeURIComponent(reportId)}`, {
    method: 'GET'
  }, '获取报告详情失败');
}

export async function getClipReportComments(reportId, afterId = 0) {
  const query = afterId ? `?after_id=${encodeURIComponent(afterId)}` : '';
  return requestJson(`/api/clip-reports/${encodeURIComponent(reportId)}/comments${query}`, {}, '评论加载失败');
}

export async function createClipReportComment(reportId, payload) {
  return requestJson(`/api/clip-reports/${encodeURIComponent(reportId)}/comments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  }, '评论发送失败');
}

export async function getClipReportUnlockQuote(reportId, payload = {}) {
  if (!reportId) throw new Error('reportId required');
  return requestJson(`/api/clip-reports/${encodeURIComponent(reportId)}/unlock-quote`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  }, '获取解锁报价失败');
}

export async function unlockClipReport(reportId, payload = {}) {
  if (!reportId) throw new Error('reportId required');
  return requestJson(`/api/clip-reports/${encodeURIComponent(reportId)}/unlock`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  }, '解锁报告失败');
}

export async function getUserPointsWallet() {
  return requestJson('/api/user/points/wallet', { cache: 'no-store' }, '获取积分钱包失败');
}

export async function claimDailyLoginReward() {
  return requestJson('/api/auth/daily-reward', { method: 'POST' }, '领取每日积分失败');
}

export async function getPointRewardRules() {
  return requestJson('/api/points/reward-rules', {}, '获取积分奖励规则失败');
}

export async function getUserPointsTransactions(params = {}) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return;
    query.append(key, String(value));
  });
  const url = `/api/user/points/transactions${query.toString() ? `?${query.toString()}` : ''}`;
  return requestJson(url, { method: 'GET' }, '获取积分流水失败');
}

export async function rechargePoints(payload = {}) {
  return requestJson('/api/user/points/recharge', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  }, '充值失败');
}

export async function getUserNotifications(params = {}) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return;
    query.append(key, String(value));
  });
  const url = `/api/user/notifications${query.toString() ? `?${query.toString()}` : ''}`;
  return requestJson(url, { method: 'GET' }, '获取站内信失败');
}

export async function getBillingConfig() {
  return requestJson('/api/admin/billing/config', { method: 'GET' }, '获取计费配置失败');
}

export async function updateBillingConfig(payload = {}) {
  return requestJson('/api/admin/billing/config', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  }, '更新计费配置失败');
}

export async function getRechargePackages() {
  return requestJson('/api/admin/recharge-packages', { method: 'GET' }, '获取充值档位失败');
}

export async function saveRechargePackage(payload = {}) {
  return requestJson('/api/admin/recharge-packages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  }, '保存充值档位失败');
}
