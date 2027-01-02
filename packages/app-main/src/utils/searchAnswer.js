export const resultKey = item => `${item.platform}-${item.video_id}-${item.start_ms}`

/** 把结论里的 [1] 拆成可点击的编号：[{ text }, { ref: 1 }, …] */
export function answerParts(text) {
  return text.split(/\[(\d+)\]/)
    .map((part, i) => i % 2 ? { ref: Number(part) } : { text: part })
    .filter(part => part.ref || part.text)
}

/**
 * 把 AI 的判断合并进搜索结果。judged 是相关的片段，ref 与结论里的编号对应；
 * 预览改为 AI 给出的依据，播放位置也移到第一句依据。
 */
export function mergeJudgement(items, judged, toItem) {
  const merged = new Map(items.map(item => [item.key, item]))
  for (const { ref, relevance, reason, evidence, match_ms, ...raw } of judged) {
    // 两次请求之间索引可能更新过，搜索结果里没有的就补上
    const item = merged.get(resultKey(raw)) || toItem({ ...raw, match_ms })
    merged.set(item.key, {
      ...item, ref, relevance, reason, match_ms,
      preview: evidence.length ? evidence : item.preview,
      cited: evidence.map(line => line.start_ms)
    })
  }
  return [...merged.values()]
}

/** 有相关片段时，相关的按编号排在前面，其余归为一组供展开 */
export function groupResults(items) {
  const related = items.filter(item => item.ref).sort((a, b) => a.ref - b.ref)
  return { related, others: items.filter(item => !item.ref) }
}
