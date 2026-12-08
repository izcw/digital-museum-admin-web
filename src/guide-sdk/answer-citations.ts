export interface StageEvidence {
  sourceType?: 'collection' | 'knowledge' | 'theme-clip'
  knowledgeBaseId?: string | number
  document?: string
  knowledgeBase?: string
  answerQuote?: string
  excerpt?: string
  media?: { type: 'image' | 'video'; src: string; title: string }[]
  cited?: boolean
}

export function citationLabel(item: StageEvidence) {
  const kind =
    item.sourceType ?? (item.knowledgeBaseId === 'collections' ? 'collection' : 'knowledge')
  const type = { collection: '藏品', knowledge: '知识库', 'theme-clip': '主题片段' }[kind]
  const name = (kind === 'knowledge' ? item.knowledgeBase || item.document : item.document)?.trim()
  return name && type ? '「' + type + '」 · 《' + name + '》' : ''
}

export function citationSegments(text: string, evidence: readonly StageEvidence[] = []) {
  const ranges = evidence.flatMap((item) => {
    if (!item.cited) return []
    const source = citationLabel(item)
    const name = item.document?.trim()
    const quote = item.answerQuote?.trim()
    const knowledge =
      item.sourceType === 'knowledge' ||
      (!item.sourceType && item.knowledgeBaseId !== 'collections')
    const historical =
      knowledge && !quote && item.excerpt ? matchingEvidenceSentence(text, item.excerpt) : undefined
    const anchors = knowledge
      ? [quote, historical, name, item.knowledgeBase?.trim()]
      : [name, quote, item.knowledgeBase?.trim()]
    const anchor = anchors.find((part) => part && text.includes(part))
    if (!source || !anchor) return []
    const start = text.indexOf(anchor)
    return [{ start, end: start + anchor.length, source }]
  })
  const boundaries = [
    ...new Set([0, text.length, ...ranges.flatMap((r) => [r.start, r.end])])
  ].sort((a, b) => a - b)
  const content: { text: string; source?: string }[] = []
  for (let i = 1; i < boundaries.length; i++) {
    const start = boundaries[i - 1],
      end = boundaries[i]
    const sources = ranges.filter((r) => r.start <= start && end <= r.end).map((r) => r.source)
    const source = [...new Set(sources)].join('\n\n')
    const part = text.slice(start, end)
    content.push(source ? { text: part, source } : { text: part })
  }
  return content
}

// Old records can lack a verbatim answerQuote. Only use an unambiguous factual
// phrase (a quoted title or a matching count with its unit) from the cited passage.
function matchingEvidenceSentence(text: string, excerpt: string) {
  const factualPhrase = /《[^《》\n]{2,60}》|\d+(?:\.\d+)?\s*(?:枚|件|厘米|毫米|公斤|千克|米|年)/gu
  const facts = new Set(excerpt.match(factualPhrase))
  if (!facts.size) return
  const sentences = [...new Intl.Segmenter('zh', { granularity: 'sentence' }).segment(text)]
    .map((s) => s.segment.trim())
    .filter((s) => s.match(factualPhrase)?.some((fact) => facts.has(fact)))
  return sentences.length === 1 ? sentences[0] : undefined
}
