import type { DebugLibrary } from '@/api/guide-debug'
import { readResourceDocument } from '../../knowledge/knowledge-documents'
import { aiState, type KnowledgeResource } from '../../shared/ai-store'

const cache = new WeakMap<KnowledgeResource, { version: string; parts: Promise<string[]> }>()
function readParts(file: KnowledgeResource): Promise<string[]> {
  if (!file.assetKey && file.segments?.length) return Promise.resolve(file.segments)
  const version = [file.assetKey, file.parsedAt, file.updatedAt].join('/')
  const saved = cache.get(file)
  if (saved?.version === version) return saved.parts
  const parts = readResourceDocument(file).then((doc) =>
    doc.segments.length
      ? doc.segments
      : doc.faqEntries.map((item) => item.question + '\n' + item.answer)
  )
  cache.set(file, { version, parts })
  void parts.catch(() => cache.delete(file))
  return parts
}

function keywords(input: string) {
  const latin = input.toLowerCase().match(/[a-z0-9]{2,}/g) || []
  const chinese = (input.match(/[\u3400-\u9fff]+/g) || []).flatMap((word) =>
    Array.from({ length: Math.max(word.length - 1, 0) }, (_, i) => word.slice(i, i + 2))
  )
  return Array.from(new Set([...latin, ...chinese])).slice(0, 64)
}
export async function debugKnowledge(ids: number[], text: string, signal: AbortSignal) {
  const terms = keywords(text)
  const score = (value: string) => {
    const normalized = value.toLowerCase()
    return terms.reduce((sum, term) => sum + Number(normalized.includes(term)), 0)
  }
  const enabled = aiState.knowledge.filter(
    (base) => ids.includes(base.id) && base.status === 'enabled'
  )
  let limited = enabled.length > 16
  const libraries: DebugLibrary[] = enabled.slice(0, 16).map((base) => ({
    id: String(base.id),
    name: base.name,
    documents: []
  }))
  const queues = libraries.map((library) =>
    (aiState.resourcesByBase[Number(library.id)] || [])
      .filter((file) => file.status !== 'disabled' && file.parseStatus === '已完成')
      .map((file) => ({ file, rank: score(file.name) }))
      .sort((a, b) => b.rank - a.rank)
  )
  const queued: { library: DebugLibrary; file: KnowledgeResource }[] = []
  for (let i = 0; queues.some((queue) => i < queue.length); i++) {
    for (let j = 0; j < queues.length; j++) {
      const item = queues[j][i]
      if (!item) continue
      if (queued.length >= 160) {
        limited = true
        break
      }
      queued.push({ library: libraries[j], file: item.file })
    }
    if (queued.length >= 160) {
      limited ||= queues.reduce((n, q) => n + q.length, 0) > 160
      break
    }
  }
  const ranked: {
    library: DebugLibrary
    file: KnowledgeResource
    index: number
    text: string
    score: number
  }[] = []
  const unavailable: string[] = []
  // Bound simultaneous IndexedDB reads while resolving immutable file revisions.
  for (let offset = 0; offset < queued.length; offset += 6) {
    signal.throwIfAborted()
    await Promise.all(
      queued.slice(offset, offset + 6).map(async ({ library, file }) => {
        let parts: string[]
        try {
          parts = await readParts(file)
        } catch {
          unavailable.push(file.name)
          return
        }
        const titleScore = score(file.name)
        const candidates = parts
          .map((part, index) => ({
            library,
            file,
            index,
            text: part.trim(),
            score: score(part) + titleScore
          }))
          .filter((item) => item.text)
          .sort((a, b) => b.score - a.score || a.index - b.index)
        limited ||= candidates.length > 32
        ranked.push(...candidates.slice(0, 32))
      })
    )
  }
  signal.throwIfAborted()
  let remaining = 120000
  const documents = new Map<KnowledgeResource, { index: number; text: string }[]>()
  for (const item of ranked.sort(
    (a, b) => b.score - a.score || a.index - b.index || a.file.id - b.file.id
  )) {
    if (!remaining) {
      limited = true
      break
    }
    const part = item.text.slice(0, Math.min(remaining, 2000))
    limited ||= part.length !== item.text.length
    const parts = documents.get(item.file) || []
    parts.push({ index: item.index, text: part })
    documents.set(item.file, parts)
    remaining -= part.length
  }
  for (const { library, file } of queued) {
    const parts = documents.get(file)?.sort((a, b) => a.index - b.index)
    if (!parts?.length) continue
    library.documents.push({
      id: String(file.id),
      name: file.name,
      path: file.preview?.startsWith('/knowledge-packs/') ? file.preview : undefined,
      segments: parts.map((part) => part.text),
      segmentNumbers: parts.map((part) => part.index + 1)
    })
  }
  return { libraries, limited, unavailable }
}
