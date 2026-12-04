import { apiServerRequest } from '@/api/auth'
import { aiState, resolveScript } from './ai-store'
import {
  guideReplyLanguages,
  guideVoiceBindings,
  sceneState,
  type GuideRelease
} from './scene-store'
import { accessActionGroups, actionPlaylist, actionVideoUrl } from '../digital/detail/action-groups'
import { debugKnowledge } from '../digital/detail/debug-knowledge'

type PublishedGuide = {
  id: string
  releaseKey: string
  publicationId?: string
  withdrawn?: boolean
  publishSchoolId?: number | null
}
interface Catalog {
  revision: number
  defaultGuideId: string
  guides: PublishedGuide[]
}
async function readCatalog() {
  return (await apiServerRequest.get<Catalog>('/guide-runtime/catalog')).data
}
async function store(catalog: Catalog) {
  const body = new FormData()
  body.set('catalog', JSON.stringify(catalog))
  await apiServerRequest.put('/guide-runtime/catalog', body, { timeout: 60000 })
}
async function mediaAsset(input?: string | File) {
  if (!input) return ''
  let file: Blob
  if (typeof input === 'string') {
    if (/^\/guide-runtime\/assets\/[\da-f]{64}$/.test(input)) return input
    const url = new URL(input, document.baseURI)
    if (url.protocol === 'https:' && url.origin !== location.origin) return url.href
    if (url.origin !== location.origin && url.protocol !== 'data:')
      throw new Error('形象素材需要使用本地文件或 HTTPS 地址')
    const response = await fetch(url)
    if (!response.ok) throw new Error('无法读取数字人素材')
    file = await response.blob()
  } else file = input
  const body = new FormData()
  body.set('file', file, 'guide-media')
  return (
    await apiServerRequest.post<{ url: string }>('/guide-runtime/assets', body, { timeout: 120000 })
  ).data.url
}
export async function publishRuntimeGuide(release: GuideRelease) {
  const catalog = await readCatalog()
  const config = release.configuration!
  const profile = release.snapshot
  const home = config.scenes.find((s) => s.id === 'home') ?? config.scenes[0]
  const brain = aiState.models.find((m) => m.id === home?.modelId && m.status === 'enabled')
  const speech = aiState.models.find(
    (m) => m.id === config.speech?.modelId && m.status === 'enabled'
  )
  const byLanguage = guideVoiceBindings(config.speech)
  const welcome = resolveScript({ id: profile.id, scripts: home?.scripts }, 'welcome')
  const locale =
    guideReplyLanguages.find((l) => l.value === config.speech?.language)?.locale ?? 'zh-CN'
  const welcomeLanguage = locale === 'en-US' ? 'en' : locale === 'yue-HK' ? 'yue' : 'zh'
  const translation = welcome?.translations?.[welcomeLanguage]
  const groups = await accessActionGroups(profile.id)
  const [avatar, face, motion, knowledge] = await Promise.all([
    mediaAsset(profile.avatar),
    mediaAsset(profile.faceCloseup),
    actionPlaylist(groups, (item) =>
      mediaAsset(typeof item.source === 'string' ? actionVideoUrl(item) : item.source)
    ),
    debugKnowledge(home?.knowledgeIds || [], '', new AbortController().signal)
  ])
  if (knowledge.unavailable.length)
    throw new Error('无法读取知识文档：' + knowledge.unavailable.join('、'))
  const publicationId = Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) =>
    n.toString(16).padStart(2, '0')
  ).join('')
  const entry = {
    id: profile.id,
    name: profile.name,
    avatar,
    face,
    video: motion.idle[0] || '',
    motion,
    persona: profile.role,
    description: release.publicDescription,
    greeting: String(
      translation?.spokenContent ||
        translation?.content ||
        welcome?.spokenContent ||
        welcome?.content ||
        ''
    ).slice(0, 400),
    ruleIds: home?.promptId ? [String(home.promptId)] : [],
    phraseIds: [
      ...new Set(
        Object.values(home?.scripts || {})
          .filter(Boolean)
          .map(String)
      )
    ],
    gender: (profile as typeof profile & { gender?: string }).gender,
    scope: config.usageScope,
    rate: profile.rate,
    pitch: config.speech?.pitch,
    volume: config.speech?.volume,
    language: locale,
    voices: guideReplyLanguages.map((l) => ({
      language: l.locale,
      voiceId: byLanguage[l.value]?.voiceId || '',
      voiceName: byLanguage[l.value]?.voiceName || ''
    })),
    chatModel: brain?.model,
    chatEndpoint: brain?.credentialToken ? brain.baseUrl : '',
    chatCredential: brain?.credentialToken || '',
    speechModel: speech?.model,
    speechEndpoint: speech?.credentialToken ? speech.baseUrl : '',
    speechCredential: speech?.credentialToken || '',
    knowledge: knowledge.libraries,
    publicationId
  }
  const schools = release.scope === 'all' ? [null] : release.schools.map((s) => Number(s.id))
  for (const publishSchoolId of schools) {
    const i = catalog.guides.findIndex(
      (g) => g.id === profile.id && (g.publishSchoolId ?? null) === publishSchoolId
    )
    const row = {
      ...entry,
      publishSchoolId,
      releaseKey: profile.id + ':' + (publishSchoolId ?? 'all')
    }
    if (i < 0) catalog.guides.push(row)
    else catalog.guides[i] = row
  }
  if (!catalog.defaultGuideId || profile.id === sceneState.defaultGuideId)
    catalog.defaultGuideId = profile.id
  await store(catalog)
  return { publicationId, limited: knowledge.limited }
}
export async function withdrawRuntimeGuide(release: GuideRelease) {
  if (!release.publicationId) return
  const catalog = await readCatalog()
  const affected = catalog.guides.filter(
    (g) => g.id === release.guideId && g.publicationId === release.publicationId
  )
  if (!affected.length) return
  for (const guide of affected) guide.withdrawn = true
  await store(catalog)
}
export async function setRuntimeDefault(id: string) {
  const catalog = await readCatalog()
  if (!catalog.guides.some((g) => g.id === id && !g.withdrawn)) return false
  catalog.defaultGuideId = id
  await store(catalog)
  return true
}
