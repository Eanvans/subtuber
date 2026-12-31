/**
 * 把文本按搜索词拆成 [{ text, match }]。词来自搜索接口：英文是小写单词，中文是相邻两字，
 * 重叠或相连的匹配会合并。英文只从词首匹配，避免 "art" 标出 "start"。
 */
export function highlightTerms(text, terms) {
  const long = terms.filter(term => [...term].length > 1)
  const lower = text.toLowerCase()
  const marked = new Array(text.length).fill(false)
  // 个别字符转小写后长度会变，位置对不上，此时不高亮。
  if (lower.length === text.length) {
    for (const term of long.length ? long : terms) {
      for (let at = lower.indexOf(term); at >= 0; at = lower.indexOf(term, at + 1)) {
        if (/^[a-z]/.test(term) && at > 0 && /[a-z]/.test(lower[at - 1])) continue
        marked.fill(true, at, at + term.length)
      }
    }
  }
  const parts = []
  for (let from = 0, to = 0; from < text.length; from = to) {
    while (to < text.length && marked[to] === marked[from]) to++
    parts.push({ text: text.slice(from, to), match: marked[from] })
  }
  return parts
}
