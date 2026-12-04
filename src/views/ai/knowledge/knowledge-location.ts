import type { TurnEvidence } from '@/api/conversation-records'

type Base = { id: string | number; name: string }
type File = Base & { preview?: string; originalName?: string }
// Compare a saved excerpt against today's document without putting its text in a URL.
export function excerptSignature(text: string, limit = 1600) {
  const excerpt = text.trim().slice(0, limit)
  let hash = 2166136261
  for (let i = 0; i < excerpt.length; i++) hash = Math.imul(hash ^ excerpt.charCodeAt(i), 16777619)
  return `${excerpt.length}-${(hash >>> 0).toString(16)}`
}
export function locateKnowledge(
  source: TurnEvidence,
  bases: Base[],
  files: Record<string, File[]>,
  document: boolean
) {
  const baseId = source.knowledgeBaseId ?? source.libraryId
  const matches = bases.filter((b) =>
    baseId != null ? String(b.id) === String(baseId) : b.name === source.knowledgeBase
  )
  if (matches.length !== 1) return
  const base = matches[0]
  const query: Record<string, string> = { libraryId: String(base.id) }
  if (document) {
    const resources = files[String(base.id)] || []
    const resourceId = source.resourceId ?? source.documentId
    let matching =
      resourceId == null ? [] : resources.filter((f) => String(f.id) === String(resourceId))
    if (!matching.length && source.resourceId == null) {
      matching = resources.filter(
        (f) => f.preview && (f.preview === source.url || f.preview === source.documentId)
      )
      if (!matching.length && (resourceId == null || !/^\d+$/.test(String(resourceId))))
        matching = resources.filter(
          (f) => f.name === source.document || f.originalName === source.document
        )
    }
    if (matching.length !== 1) return
    query.resourceId = String(matching[0].id)
    const position =
      source.chunkId?.match(/#(\d+)$/)?.[1] || source.locator?.match(/^第\s*(\d+)\s*段$/)?.[1]
    if (position && Number.isSafeInteger(Number(position)) && Number(position) > 0) {
      query.segment = position
      if (source.excerpt?.trim()) query.excerptKey = excerptSignature(source.excerpt)
    }
  }
  return { name: 'AiKnowledgeBase', query }
}
