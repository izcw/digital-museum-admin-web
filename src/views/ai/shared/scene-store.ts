import { nextTick, reactive, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { isAxiosError } from 'axios'
import { ownsLegacyGuideData, readGuideDraft, writeGuideDraft } from '@/api/guide-drafts'
import { migrateStoredActions } from '../digital/detail/action-groups'
import {
  aiState,
  clearRetiredKnowledgeReferences,
  clone,
  publicModel,
  promptRelease,
  referenceProviders,
  resolveScript,
  scriptEvents
} from './ai-store'
import defaultGuideAvatar from '@/assets/images/avatar/avatar1.webp'
import { guideRoleFor } from './guide-roles'

export interface Scene {
  digitalIds: string[]
  defaultDigitalId: string
  id: string
  name: string
  description: string
  form: string
  modelId: number
  collectionIds?: string[]
  knowledgeIds: number[]
  promptId: number
  promptVersion: number
  templateId: string
  external: boolean
  sourceIds: string[]
  idleMinutes: number
  historyTurns: number
  resume: boolean
  interrupt: boolean
  image: boolean
  video: boolean
  scripts: Record<string, number>
}
export interface Narration {
  id: string
  kind: string
  name: string
  knowledgeId?: number
  facts: string
  source: string
  templateId: string
  text: string
  questions: string
  reviewed: boolean
}
interface GuideReferencePhotos {
  threeView?: string
  faceCloseup?: string
}

export interface GuideRelease {
  publicationId?: string
  publicDescription?: string
  configuration?: GuideConfiguration
  dependencies?: Record<string, unknown>
  id: string
  guideId: string
  version: number
  at: string
  note: string
  scope: 'all' | 'schools'
  schools: { id: string; name: string }[]
  snapshot: GuideReferencePhotos & {
    avatar?: string
    id: string
    enabled: boolean
    name: string
    role: string
    voice: string
    rate: number
    full: string
    half: string
    sprite: string
  }
}
export interface GuideVoiceBinding {
  voiceId: string
  voiceName: string
  age?: string
  gender?: string
}

export const guideReplyLanguages = [
  { value: 'Chinese', label: '中文（普通话）', shortLabel: '普通话', locale: 'zh-CN' },
  { value: 'Chinese,Yue', label: '中文 (粤语)', shortLabel: '粤语', locale: 'yue-HK' },
  { value: 'English', label: '英语', shortLabel: '英语', locale: 'en-US' }
]

export type GuideUsageScope =
  | { kind: 'public' }
  | { kind: 'device'; codes: string[] }
  | { kind: 'school'; schools: { id: string; name: string }[] }

export interface GuideConfiguration {
  usageScope?: GuideUsageScope
  speech?: {
    modelId: number
    language: string
    voiceId: string
    voiceName: string
    voicesByLanguage?: Record<string, GuideVoiceBinding>
    pitch?: number
    volume?: number
  }
  scenes: Scene[]
  templates: { id: string; name: string; content: string }[]
  sources: { id: string; name: string; url: string; enabled: boolean }[]
  narrations: Narration[]
}

export function guideVoiceBindings(
  speech?: GuideConfiguration['speech']
): Record<string, GuideVoiceBinding> {
  if (speech?.voicesByLanguage) return speech.voicesByLanguage
  if (!speech?.language || !speech.voiceId) return {}
  return {
    [speech.language]: { voiceId: speech.voiceId, voiceName: speech.voiceName || '已配置音色' }
  }
}

export const guideGenderOptions = ['男', '女', '中性'] as const
export type GuideGender = (typeof guideGenderOptions)[number]
const presetGenders: Record<string, GuideGender> = {
  'digital-guide': '男',
  'li-bai': '男',
  'du-fu': '男',
  'li-qingzhao': '女',
  'zhi-jin': '女',
  'mo-zhu': '女',
  'qing-he': '女',
  'xing-fan': '女',
  'zhi-wei': '女'
}
export function guideGender(guide: { id: string; gender?: GuideGender }): GuideGender {
  return guide.gender ?? presetGenders[guide.id] ?? '男'
}

function createSampleGuide({
  portrait,
  ...guide
}: GuideReferencePhotos & {
  portrait: string
  gender?: GuideGender
  id: string
  name: string
  voice: string
}) {
  return {
    ...guide,
    role: guideRoleFor(guide.name),
    avatar: `${import.meta.env.BASE_URL}digital-human/${portrait}`,
    enabled: true,
    rate: 1,
    full: '',
    half: '',
    sprite: ''
  }
}

const defaultGuide = createSampleGuide({
  id: 'zhi-jin',
  portrait: 'a-yang.png',
  name: '阿央',
  voice: '温暖自然'
})
const sampleGuides = [
  {
    id: 'digital-guide',
    portrait: 'digital-guide.webp',
    name: '数字讲解员',
    voice: '清朗沉稳'
  },
  {
    id: 'du-fu',
    portrait: 'du-fu.png',
    name: '杜甫',
    voice: '沉厚舒缓'
  },
  {
    id: 'li-qingzhao',
    portrait: 'li-qingzhao.webp',
    name: '李清照',
    voice: '清柔婉转'
  }
].map(createSampleGuide)

const traditionalGuides = [
  {
    id: 'mo-zhu',
    portrait: 'mo-zhu.png',
    name: '墨竹',
    voice: '从容清晰'
  },
  {
    id: 'qing-he',
    portrait: 'qing-he.png',
    name: '青禾',
    voice: '轻柔明快'
  }
].map(createSampleGuide)

const contemporaryGuides = [
  {
    id: 'xing-fan',
    portrait: 'xing-fan.png',
    name: '星帆',
    voice: '明快亲切'
  },
  {
    id: 'zhi-wei',
    portrait: 'zhi-wei.png',
    name: '知微',
    voice: '清晰沉静'
  }
].map(createSampleGuide)

const wangWei = createSampleGuide({
  id: 'shu-heng',
  portrait: 'shu-heng.png',
  name: '王维',
  gender: '男',
  voice: '清朗温和'
})

const guideCatalogUpdates = [
  { version: 2, guides: traditionalGuides },
  { version: 3, guides: contemporaryGuides },
  {
    version: 6,
    guides: [
      createSampleGuide({
        id: 'li-bai',
        portrait: 'li-bai.png',
        name: '李白',
        voice: '清朗洒脱'
      })
    ]
  },
  {
    version: 8,
    guides: [
      wangWei,
      createSampleGuide({
        id: 'ying-lan',
        portrait: 'ying-lan.png',
        name: '映岚',
        gender: '女',
        voice: '柔和明亮'
      })
    ]
  }
]
const defaultChatId = aiState.models.find((m) => m.purpose === 'chat' && m.isDefault)?.id ?? 0
const defaults = {
  modelCatalogVersion: 1,
  sampleGuidesAdded: true,
  guideCatalogVersion: 12,
  defaultGuideId: defaultGuide.id,
  guideDeviceCodes: {} as Record<string, string>,
  guideConfigurations: {} as Record<string, GuideConfiguration>,
  guideReleases: [] as GuideRelease[],
  withdrawnGuideReleases: [] as string[],
  identities: [
    defaultGuide,
    ...sampleGuides,
    ...guideCatalogUpdates.flatMap((update) => update.guides)
  ],
  scenes: [
    {
      id: 'home',
      name: '首页综合问答',
      description: '全站文物、已有内容与中华历史文化',
      form: 'full'
    },
    {
      id: 'museum',
      name: '小小博物馆',
      description: '围绕当前文物讲解，支持文化延伸问答',
      form: 'half'
    },
    {
      id: 'knowledge',
      name: '央博知识库',
      description: '围绕当前知识库主题讲解，支持综合问答',
      form: 'sprite'
    }
  ].map(
    (s) =>
      ({
        ...s,
        digitalIds: [defaultGuide.id],
        defaultDigitalId: defaultGuide.id,
        modelId: defaultChatId,
        knowledgeIds: [],
        promptId: s.id === 'home' ? 1 : 2,
        promptVersion: 1,
        templateId: s.id === 'knowledge' ? 'theme' : 'artifact',
        external: false,
        sourceIds: [] as string[],
        idleMinutes: 5,
        historyTurns: 6,
        resume: true,
        interrupt: true,
        image: true,
        video: true,
        scripts: {}
      }) as Scene
  ),
  templates: [
    {
      id: 'artifact',
      name: '文物讲解',
      content: '它是什么\n所属时代\n可观察的外形特征\n用途与工艺\n文化意义\n互动提问'
    },
    {
      id: 'theme',
      name: '文化主题讲解',
      content: '主题概览\n历史背景\n关键人物、事件与文物\n文化特点\n与今天的联系\n推荐探索'
    }
  ],
  sources: [] as { id: string; name: string; url: string; enabled: boolean }[],
  narrations: [] as Narration[],
  releases: [] as { version: number; at: string; note: string; snapshot: any }[],
  assignments: [] as { sceneId: string; version: number; at: string; status: string }[]
}
const key = 'museum-ai-scenes-v1'
export const sceneState = reactive(clone(defaults))
type GuideCandidate = { id: string; enabled?: boolean }

function resolveDefaultGuideId(guides: GuideCandidate[], ...preferred: string[]) {
  const eligible = guides.filter((guide) => guide.enabled !== false)
  return (
    [...preferred, defaultGuide.id].find((id) => eligible.some((guide) => guide.id === id)) ??
    eligible[0]?.id ??
    ''
  )
}

function updateSceneGuides(
  scenes: Scene[],
  previous: string,
  next: string,
  removed: string[] = []
) {
  return scenes.map((scene) => {
    const inheritsDefault =
      scene.defaultDigitalId === previous && scene.digitalIds.every((id) => id === previous)
    const followsChange = previous !== next && (scene.id === 'home' || inheritsDefault)
    const lostDefault = removed.includes(scene.defaultDigitalId)
    if (!followsChange && !lostDefault && !scene.digitalIds.some((id) => removed.includes(id)))
      return scene
    const digitalIds =
      followsChange && inheritsDefault ? [] : scene.digitalIds.filter((id) => !removed.includes(id))
    let defaultDigitalId = scene.defaultDigitalId
    if (followsChange) defaultDigitalId = next
    else if (lostDefault) defaultDigitalId = digitalIds[0] ?? next
    if (defaultDigitalId && !digitalIds.includes(defaultDigitalId))
      digitalIds.push(defaultDigitalId)
    return { ...scene, defaultDigitalId, digitalIds }
  })
}

export function setDefaultGuide(id: string) {
  const guide = sceneState.identities.find((item) => item.id === id)
  if (!guide || guide.enabled === false) throw new Error('请选择已启用的数字人')
  const previous = sceneState.defaultGuideId
  if (previous === id) return
  const scenes = updateSceneGuides(sceneState.scenes, previous, id)
  sceneState.defaultGuideId = id
  sceneState.scenes = scenes
}

export function guideUsageScope(id: string): GuideUsageScope {
  const scope = sceneState.guideConfigurations[id]?.usageScope
  if (scope) return scope
  const code = sceneState.guideDeviceCodes[id]
  return code ? { kind: 'device', codes: [code] } : { kind: 'public' }
}
export function guideConfiguration(id: string): GuideConfiguration {
  if (!sceneState.guideConfigurations[id])
    sceneState.guideConfigurations[id] = clone({
      scenes: sceneState.scenes.map((s) => ({ ...s, digitalIds: [id], defaultDigitalId: id })),
      templates: sceneState.templates,
      sources: sceneState.sources,
      narrations: sceneState.narrations
    })
  return sceneState.guideConfigurations[id]
}
export function guideConfigurationIssues(id: string) {
  const config = guideConfiguration(id)
  const issues = config.scenes.flatMap((s) =>
    sceneIssues(s, config, false, [id]).map((issue) => `${s.name}：${issue}`)
  )
  if (config.speech) {
    if (
      !aiState.models.some(
        (m) => m.id === config.speech!.modelId && m.purpose === 'tts' && m.status === 'enabled'
      )
    )
      issues.push('声音与音色：请选择已启用的语音合成模型')
    if (!config.speech.voiceId || !config.speech.language)
      issues.push('声音与音色：请选择音色和默认语种')
  }
  return issues
}
function resolvedScriptIds(scene: Scene, guideIds = scene.digitalIds) {
  const ids = new Set<number>()
  for (const id of guideIds) {
    for (const event of scriptEvents) {
      const script = resolveScript({ id, scripts: scene.scripts }, event.key)
      if (script) ids.add(script.id)
    }
  }
  return ids
}
function publicationScripts(scenes: Scene[], guideId?: string) {
  const referenced = new Set(
    scenes.flatMap((scene) => [...resolvedScriptIds(scene, guideId ? [guideId] : scene.digitalIds)])
  )
  return aiState.script.filter((script) => referenced.has(script.id))
}
function sceneUses(scene: Scene, kind: string, id: number, guideIds = scene.digitalIds) {
  switch (kind) {
    case 'model':
      return scene.modelId === id
    case 'prompt':
      return scene.promptId === id
    case 'script':
      return Object.values(scene.scripts).includes(id) || resolvedScriptIds(scene, guideIds).has(id)
    default:
      return false
  }
}
referenceProviders.push((kind, id) => {
  const guides =
    kind === 'script'
      ? sceneState.identities.map((guide) => guide.id)
      : Object.keys(sceneState.guideConfigurations)
  return guides.flatMap((guideId) => {
    const config = sceneState.guideConfigurations[guideId]
    const used =
      (kind === 'model' && config?.speech?.modelId === id) ||
      (config?.scenes ?? sceneState.scenes).some((scene) => sceneUses(scene, kind, id, [guideId]))
    return used
      ? ['数字人：' + (sceneState.identities.find((p) => p.id === guideId)?.name || guideId)]
      : []
  })
})
export function publishGuide(
  guideId: string,
  scope: GuideRelease['scope'],
  schools: GuideRelease['schools'],
  note: string
) {
  const guide = sceneState.identities.find((p) => p.id === guideId)
  if (!guide?.enabled || !guide.name.trim() || !guide.role.trim() || !guide.voice.trim())
    throw new Error('请完善并启用数字人草稿')
  if (scope === 'schools' && (!schools.length || schools.some((s) => !s.id || !s.name)))
    throw new Error('请选择发布学校')
  if (!note.trim()) throw new Error('请填写发布说明')
  const config = guideConfiguration(guideId)
  const issues = guideConfigurationIssues(guideId)
  if (issues.length) throw new Error(issues.join('；'))
  const version =
    Math.max(
      0,
      ...sceneState.guideReleases.filter((r) => r.guideId === guideId).map((r) => r.version)
    ) + 1
  const release: GuideRelease = {
    id: `${guideId}:v${version}`,
    guideId,
    version,
    at: new Date().toLocaleString(),
    note: note.trim(),
    scope,
    schools: scope === 'all' ? [] : clone(schools),
    snapshot: clone(guide),
    configuration: clone({ ...config, usageScope: guideUsageScope(guideId) }),
    dependencies: clone({
      models: aiState.models
        .filter(
          (m) => m.id === config.speech?.modelId || config.scenes.some((s) => s.modelId === m.id)
        )
        .map(publicModel),
      prompts: config.scenes.map((s) => promptRelease(s.promptId, s.promptVersion)),
      rules: publicationScripts(config.scenes, guideId)
    })
  }
  sceneState.guideReleases.unshift(release)
  return release
}
export function activeGuideRelease(guideId: string, schoolId: string) {
  const records = sceneState.guideReleases
    .filter((r) => r.guideId === guideId)
    .sort((a, b) => b.version - a.version)
  // An explicit school assignment overrides the global assignment, including withdrawal.
  const release =
    records.find((r) => r.scope === 'schools' && r.schools.some((s) => s.id === schoolId)) ||
    records.find((r) => r.scope === 'all')
  return release && !sceneState.withdrawnGuideReleases.includes(release.id) ? release : undefined
}
export function resolveGuideRelease(guideId: string, schoolId: string, deviceCode = '') {
  const release = activeGuideRelease(guideId, schoolId)
  const scope = release?.configuration?.usageScope
  if (scope?.kind === 'device' && !scope.codes.includes(deviceCode)) return undefined
  if (scope?.kind === 'school' && !scope.schools.some((s) => s.id === schoolId)) return undefined
  return release
}
// Migrate earlier single-guide drafts and snapshots without modifying their stored history.
export function migrateSceneData(saved: any) {
  let identities =
    saved.identities ||
    (saved.identity
      ? [{ ...saved.identity, id: 'guide-default', enabled: true }]
      : clone(defaults.identities))
  // Add the new portraits once, preserving locally edited guides and later deletions.
  if (!saved.sampleGuidesAdded) {
    for (const guide of sampleGuides) {
      if (
        !identities.some(
          (p: { id: string; name: string }) => p.id === guide.id || p.name === guide.name
        )
      )
        identities.push(clone(guide))
    }
  }
  for (const update of guideCatalogUpdates) {
    if (update.version <= (saved.guideCatalogVersion ?? 1)) continue
    for (const guide of update.guides) {
      if (!identities.some((existing: { id: string }) => existing.id === guide.id)) {
        identities.push(clone(guide))
      }
    }
  }
  const upgradeDefault = (saved.guideCatalogVersion ?? 1) < 4
  const retireOldGuide =
    upgradeDefault &&
    !identities.some(
      (p: { id: string; name: string }) => p.id === 'guide-default' && p.name !== '小央'
    )
  if (upgradeDefault) {
    const previous = identities.find((p: { id: string }) => p.id === defaultGuide.id)
    identities = identities.filter(
      (p: { id: string }) =>
        p.id !== defaultGuide.id && !(retireOldGuide && p.id === 'guide-default')
    )
    identities.unshift({ ...clone(defaultGuide), ...previous })
  }
  const fallbackId =
    identities.find((p: { id: string }) => p.id === defaultGuide.id)?.id ?? identities[0]?.id ?? ''
  function migrateScene(s: Scene) {
    const replaceId = (id: string) =>
      retireOldGuide && id === 'guide-default' ? defaultGuide.id : id
    const defaultDigitalId = replaceId(s.defaultDigitalId || fallbackId)
    const digitalIds = [...new Set((s.digitalIds || [defaultDigitalId]).map(replaceId))]
    if (
      retireOldGuide &&
      s.defaultDigitalId === 'guide-default' &&
      !digitalIds.includes(defaultDigitalId)
    ) {
      digitalIds.push(defaultDigitalId)
    }
    return { ...s, defaultDigitalId, digitalIds }
  }
  const scenes = (saved.scenes || defaults.scenes).map(migrateScene)
  const homeDefault = scenes.find((scene: Scene) => scene.id === 'home')?.defaultDigitalId
  const defaultGuideId = resolveDefaultGuideId(identities, saved.defaultGuideId, homeDefault)
  const unavailableHome =
    homeDefault &&
    !identities.some((guide: GuideCandidate) => guide.id === homeDefault && guide.enabled !== false)
  const result = {
    ...clone(defaults),
    ...saved,
    defaultGuideId,
    guideCatalogVersion: Math.max(saved.guideCatalogVersion ?? 1, defaults.guideCatalogVersion),
    identities: identities.map((p: Record<string, unknown>) => {
      const version = saved.guideCatalogVersion ?? 1
      let avatar = p.avatar || defaultGuideAvatar
      if (p.id === 'du-fu' && version < 6)
        avatar = `${import.meta.env.BASE_URL}digital-human/du-fu.png`
      if (
        p.id === defaultGuide.id &&
        version < 7 &&
        (!p.avatar ||
          p.avatar === defaultGuideAvatar ||
          p.avatar === `${import.meta.env.BASE_URL}digital-human/zhi-jin.png`)
      )
        avatar = defaultGuide.avatar
      const guide = {
        ...p,
        name: p.name,
        role: p.role,
        ...(p.gender === '未设置' ? { gender: '中性' } : {}),
        avatar
      }
      if (
        p.id === defaultGuide.id &&
        ((version < 4 && p.name === '织锦') || (version < 5 && p.name === '锦央'))
      )
        guide.name = defaultGuide.name
      if (version < 9 && p.id === wangWei.id && p.name === '书衡') guide.name = wangWei.name
      if (version < 12 && typeof guide.name === 'string') {
        const preset = defaults.identities.find((identity) => identity.id === p.id)
        guide.role = guideRoleFor(guide.name, preset?.name)
      }
      return guide
    }),
    scenes:
      homeDefault !== undefined && homeDefault !== defaultGuideId
        ? updateSceneGuides(
            scenes,
            homeDefault,
            defaultGuideId,
            unavailableHome ? [homeDefault] : []
          )
        : scenes
  }
  if (retireOldGuide) {
    delete result.guideConfigurations['guide-default']
    delete result.guideDeviceCodes['guide-default']
    for (const config of Object.values<GuideConfiguration>(result.guideConfigurations)) {
      config.scenes = config.scenes.map(migrateScene)
    }
  }
  if (!saved.modelCatalogVersion) {
    for (const scene of result.scenes) scene.modelId = defaultChatId
    for (const config of Object.values<GuideConfiguration>(result.guideConfigurations)) {
      for (const scene of config.scenes) scene.modelId = defaultChatId
    }
    result.modelCatalogVersion = defaults.modelCatalogVersion
  }
  delete result.identity
  return result
}
referenceProviders.push((kind, id) =>
  sceneState.scenes.filter((s) => sceneUses(s, kind, id)).map((s) => '应用场景：' + s.name)
)
export const storageStatus = reactive({ failed: false })
let activeDraft: { scope: number; revision: number; account: string; saved: string } | undefined
let saves = Promise.resolve()

export async function loadGuideManagement(account: string, refresh = false) {
  if (activeDraft?.account === account && !refresh) return
  await saves
  if (activeDraft?.account === account && storageStatus.failed) throw new Error('更改尚未保存')
  activeDraft = undefined
  let remote = await readGuideDraft<typeof defaults>('scene')
  const legacy = ownsLegacyGuideData(remote.scope) && localStorage.getItem(key)
  if (!remote.revision) {
    const initial = legacy ? migrateSceneData(JSON.parse(legacy)) : clone(defaults)
    remote.content = initial
    if (legacy) {
      try {
        remote.revision = await writeGuideDraft('scene', remote.scope, 0, initial)
      } catch (error) {
        if (!isAxiosError(error) || error.response?.status !== 409) throw error
        remote = await readGuideDraft<typeof defaults>('scene')
      }
    }
  }
  Object.assign(sceneState, migrateSceneData(remote.content))
  await nextTick()
  await migrateStoredActions(remote.scope)
  activeDraft = {
    scope: remote.scope,
    revision: remote.revision,
    account,
    saved: JSON.stringify(remote.revision ? remote.content : sceneState)
  }
  storageStatus.failed = false
  queueSceneSave()
}

function queueSceneSave() {
  const draft = activeDraft
  if (!draft) return
  saves = saves.then(async () => {
    if (activeDraft !== draft) return
    const snapshot = JSON.stringify(sceneState)
    if (snapshot === draft.saved) return
    try {
      draft.revision = await writeGuideDraft(
        'scene',
        draft.scope,
        draft.revision,
        JSON.parse(snapshot)
      )
      draft.saved = snapshot
      storageStatus.failed = false
    } catch (error) {
      storageStatus.failed = true
      ElMessage.error({
        message:
          isAxiosError(error) && error.response?.status === 409
            ? '其他窗口已更新数字人资料，本次更改未保存，请刷新后重试'
            : '数字人资料未保存到服务端，请检查连接后重试',
        grouping: true
      })
    }
  })
}
export async function waitForGuideSave() {
  await nextTick()
  await saves
}

watch(
  () => sceneState.identities.filter((guide) => guide.enabled !== false).map((guide) => guide.id),
  (available, previous) => {
    const current = sceneState.defaultGuideId
    const next = resolveDefaultGuideId(sceneState.identities, current)
    const removed = previous.filter((id) => !available.includes(id))
    if (next === current && !removed.length) return
    sceneState.scenes = updateSceneGuides(sceneState.scenes, current, next, removed)
    sceneState.defaultGuideId = next
  }
)
watch(sceneState, queueSceneSave, { deep: true })
for (const draft of [sceneState, ...Object.values(sceneState.guideConfigurations)]) {
  draft.scenes?.forEach(clearRetiredKnowledgeReferences)
  draft.narrations?.forEach(clearRetiredKnowledgeReferences)
}

export function sceneIssues(
  scene: Scene,
  config?: GuideConfiguration,
  requirePublished = true,
  scriptGuideIds = scene.digitalIds
): string[] {
  const context = config || sceneState
  const issues: string[] = []
  if (!scene.digitalIds.length) issues.push('请至少选择一个可选数字人')
  if (!scene.digitalIds.includes(scene.defaultDigitalId)) issues.push('默认数字人必须在可选范围内')
  for (const id of scene.digitalIds) {
    const person = sceneState.identities.find((p) => p.id === id)
    if (!person?.enabled) issues.push('可选数字人已停用或不存在')
    else if (!person.name.trim() || !person.role.trim() || !person.voice.trim())
      issues.push('请完善可选数字人的名称、角色和音色')
    if (
      requirePublished &&
      !sceneState.guideReleases.some(
        (r) => r.guideId === id && !sceneState.withdrawnGuideReleases.includes(r.id)
      )
    )
      issues.push('可选数字人尚未发布或已撤回')
  }
  if (scene.id === 'home' && scene.form !== 'full') issues.push('首页需要全身展示形态')
  if (scene.id !== 'home' && scene.form === 'full') issues.push('讲解场景请选择半身或精灵形态')
  if (
    !aiState.models.some(
      (m) => m.id === scene.modelId && m.status === 'enabled' && m.purpose === 'chat'
    )
  )
    issues.push('请选择可用的对话模型')
  if (
    !aiState.prompt.some((p) => p.id === scene.promptId && p.status === 'enabled') ||
    !promptRelease(scene.promptId, scene.promptVersion)
  )
    issues.push('请选择已发布的提示词版本')
  if (
    scene.external &&
    (!scene.sourceIds.length ||
      scene.sourceIds.some((id) => !context.sources.some((s) => s.id === id && s.enabled)))
  )
    issues.push('外部查询需要启用且已选中的可信来源')
  if (
    scene.external &&
    scene.sourceIds.some((id) => {
      const source = context.sources.find((s) => s.id === id)
      try {
        return !source?.name.trim() || new URL(source.url).protocol !== 'https:'
      } catch {
        return true
      }
    })
  )
    issues.push('授权来源名称或 HTTPS 地址无效')
  if (
    scene.id !== 'home' &&
    !context.templates.some((t) => t.id === scene.templateId && t.content.trim())
  )
    issues.push('讲解模板不能为空')
  for (const event of scriptEvents) {
    if (event.optional && !scene.scripts[event.key]) continue
    if (scriptGuideIds.some((id) => !resolveScript({ id, scripts: scene.scripts }, event.key)))
      issues.push(`${event.label}话术缺失或引用失效`)
  }
  return issues
}
export function releaseScenes(note: string) {
  const issues = sceneState.scenes.flatMap((s) => sceneIssues(s).map((i) => `${s.name}：${i}`))
  if (!note.trim()) issues.push('请填写发布说明')
  if (issues.length) throw new Error(issues.join('；'))
  const modelIds = sceneState.scenes.map((s) => s.modelId)
  const models = aiState.models.filter((m) => modelIds.includes(m.id)).map(publicModel)
  const snapshot = clone({
    defaultGuideId: sceneState.defaultGuideId,
    identities: sceneState.identities
      .filter((p) => sceneState.scenes.some((s) => s.digitalIds.includes(p.id)))
      .map(
        (p) =>
          sceneState.guideReleases.find(
            (r) => r.guideId === p.id && !sceneState.withdrawnGuideReleases.includes(r.id)
          )!.snapshot
      ),
    guideReleases: sceneState.guideReleases.filter((r) =>
      sceneState.scenes.some((s) => s.digitalIds.includes(r.guideId))
    ),
    withdrawnGuideReleases: sceneState.withdrawnGuideReleases,
    scenes: sceneState.scenes,
    templates: sceneState.templates,
    sources: sceneState.sources,
    narrations: sceneState.narrations.filter((n) => n.reviewed),
    models,
    prompts: sceneState.scenes.map((s) => promptRelease(s.promptId, s.promptVersion)),
    rules: publicationScripts(sceneState.scenes),
    policy:
      '当前对象优先；资料不足时查询授权来源；区分通用背景与对象事实；证据不足兜底；输入/检索/输出/播报适龄检查；按访客和对象隔离会话'
  })
  const release = {
    version: Math.max(0, ...sceneState.releases.map((r) => r.version)) + 1,
    at: new Date().toLocaleString(),
    note: note.trim(),
    snapshot
  }
  sceneState.releases.unshift(release)
  return release
}
