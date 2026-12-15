import { uiText } from '@/locales/labels'
import { apiServerRequest } from '@/api/auth'
import { aiState, type KnowledgeResource } from '../../shared/ai-store'
import { readResourceBlob, readResourceDocument } from '../../knowledge/knowledge-documents'

export async function libraryRevision(id: number, signal?: AbortSignal) {
  return (
    await apiServerRequest.get<{ revision: string }>('/content-vectors/libraries/' + id, { signal })
  ).data.revision
}

type Media = { src: string; type: 'image' | 'video'; title: string }
const digestUrls = new Map<string, string>()
const uploaded = new Set<string>()

async function uploadMedia(file: KnowledgeResource, signal?: AbortSignal) {
  const form = new FormData()
  form.set('file', await readResourceBlob(file), file.originalName || file.name)
  const { data } = await apiServerRequest.post<{ url: string }>(
    '/content-vectors/libraries/media',
    form,
    {
      signal,
      timeout: 120000
    }
  )
  uploaded.add(data.url)
  return data.url
}

async function resourceMedia(file: KnowledgeResource, signal?: AbortSignal): Promise<Media> {
  const key = file.assetKey || JSON.stringify([file.preview, file.id, file.updatedAt])
  let src = digestUrls.get(key)
  if (!src) {
    if (crypto.subtle) {
      const blob = await readResourceBlob(file)
      const hash = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer())
      src =
        '/guide-runtime/assets/' +
        Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('')
    } else src = await uploadMedia(file, signal)
    digestUrls.set(key, src)
  }
  return { src, type: file.type === 'video' ? 'video' : 'image', title: file.name }
}

export async function librarySnapshot(id: number, signal?: AbortSignal) {
  const base = aiState.knowledge.find((item) => item.id === id)
  const documents = []
  const files = base?.status === 'enabled' ? aiState.resourcesByBase[id] || [] : []
  const related = new Map<string, Media[]>()
  for (const file of files) {
    if (!file.allowDisplay || file.status === 'disabled' || !['image', 'video'].includes(file.type))
      continue
    const media = await resourceMedia(file, signal)
    const subject = file.relatedObject?.trim()
    if (subject) related.set(subject, [...(related.get(subject) || []), media])
    documents.push({
      id: String(file.id),
      name: file.name,
      media: [media],
      segments: [[file.name, subject, file.fileDescription, file.tags].filter(Boolean).join(' · ')]
    })
  }
  for (const file of files) {
    if (file.status === 'disabled' || file.parseStatus !== '已完成') continue
    signal?.throwIfAborted()
    const doc = await readResourceDocument(file)
    const segments = [
      ...new Set([
        ...doc.segments,
        ...doc.faqEntries.map((faq) =>
          [faq.question, ...(faq.similarQuestions || []), faq.answer].join('\n')
        )
      ])
    ]
    documents.push({
      id: String(file.id),
      name: file.name,
      segments,
      ...(file.relatedObject &&
        related.has(file.relatedObject.trim()) && {
          media: related.get(file.relatedObject.trim())!.slice(0, 8)
        }),
      path: file.preview?.startsWith('/knowledge-packs/') ? file.preview : undefined
    })
  }
  return { name: base?.name || '', documents }
}

export async function syncLibrary(
  id: number,
  expected: string,
  signal?: AbortSignal,
  snapshot?: Awaited<ReturnType<typeof librarySnapshot>>
) {
  const source = snapshot ?? (await librarySnapshot(id, signal))
  for (const doc of source.documents) {
    const media = doc.media?.[0]
    if (!media || uploaded.has(media.src)) continue
    const file = aiState.resourcesByBase[id]?.find((f) => String(f.id) === doc.id)
    if (file?.allowDisplay && ['image', 'video'].includes(file.type)) {
      if ((await uploadMedia(file, signal)) !== media.src)
        throw new Error(uiText('媒体已变更，请重新同步。'))
    }
  }
  const body = new FormData()
  body.append('snapshot', new Blob([JSON.stringify({ ...source, expected })]), 'library.json')
  return (
    await apiServerRequest.put<{ revision: string }>('/content-vectors/libraries/' + id, body, {
      signal,
      timeout: 60000
    })
  ).data.revision
}
