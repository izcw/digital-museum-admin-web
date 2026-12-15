import { computed, reactive, watch } from 'vue'
import {
  createDialoguePresets,
  scriptEvents,
  upgradeDialogueDrafts
} from '../dialogue-config/presets'
import type { LlmModel } from '../llm/types'
import {
  topicFiles,
  artifactTopics,
  historyTopics,
  legacyTextileFiles,
  bronzeHandbook,
  packs as starterPacks
} from '../knowledge/data/starter-packs.json'
import { curatedTagGroups, starterFileTags } from '../knowledge/data/knowledge-tags'
import {
  categories as collectionCategories,
  periodOptions
} from '../../content/collect/collection-data'
import cover1 from '@/assets/images/cover/img1.webp'
import avatar1 from '@/assets/images/avatar/avatar1.webp'
import avatar2 from '@/assets/images/avatar/avatar2.webp'
import avatar3 from '@/assets/images/avatar/avatar3.webp'
export { scriptEvents }
export type Kind = 'knowledge' | 'prompt' | 'script' | 'digital'
export type ConfigRow = Record<string, any> & {
  id: number
  name: string
  status: 'enabled' | 'disabled'
  updatedAt: string
}
export const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value))
export const artifactTheme = '文物资料'
export const historyTheme = '从古至今'
export const artifactCategories: readonly string[] = collectionCategories
  .filter((category) => category !== '全部')
  .map((category) => category + '类')
// Keep the collection catalog's period names, placing overlapping dynasties by start date.
const earlierThan: Record<string, string> = { 十六国: '东晋', 辽: '宋', 西夏: '南宋', 金: '南宋' }
const timeline = periodOptions.flatMap<string>(({ value }) => {
  if (value === '史前时期') return []
  if (value === '三皇五帝') return ['三皇五帝（传说时代）']
  if (value === '春秋') return ['东周', value]
  return [value]
})
for (const [era, following] of Object.entries(earlierThan)) {
  timeline.splice(timeline.indexOf(era), 1)
  timeline.splice(timeline.indexOf(following), 0, era)
}
export const historyEras: readonly string[] = timeline
export const artifactEras: readonly string[] = historyEras
  .filter((era) => era !== '三皇五帝（传说时代）')
  .map((era) => (era === '中华人民共和国' ? '新中国' : era))
const subperiods: Record<string, string[]> = {
  东周: ['春秋', '战国'],
  汉: ['西汉', '东汉'],
  晋: ['西晋', '东晋'],
  宋: ['北宋', '南宋']
}
export function matchesHistoryEra(actualEra: string | undefined, filterEra: string): boolean {
  if (!filterEra) return true
  return actualEra === filterEra || !!(actualEra && subperiods[filterEra]?.includes(actualEra))
}
export const subjectTheme = '科目'
export const knowledgeSubjects: readonly string[] = [
  '语文',
  '数学',
  '英语',
  '物理',
  '化学',
  '生物',
  '政治',
  '历史',
  '地理',
  '科学',
  '综合'
]
const formerElectives = new Set([
  '信息科技',
  '信息技术',
  '通用技术',
  '音乐',
  '美术',
  '艺术',
  '体育与健康',
  '劳动',
  '其他外语',
  '综合实践活动'
])
export const defaultKnowledgeCategories: readonly string[] = [
  subjectTheme,
  artifactTheme,
  historyTheme,
  '其他'
]
export interface Release {
  version: number
  at: string
  note: string
  config: Record<string, any>
  resolved: Record<string, any>
}
const at = '2026-09-11 10:30:00'
const seeds: Record<Kind, ConfigRow[]> = {
  knowledge: [
    {
      id: 2,
      name: '青铜文明知识库',
      theme: artifactTheme,
      artifactCategory: '金属类',
      embedding: '',
      documents: 1,
      chunks: bronzeHandbook.segments.length,
      chunkSize: 600,
      overlap: 100,
      status: 'enabled',
      updatedAt: '2026-09-09 15:20:00',
      remark: '青铜器专题资料'
    },
    {
      id: 3,
      name: '瓷器艺术草稿库',
      theme: '瓷器艺术',
      embedding: '',
      documents: 0,
      chunks: 0,
      chunkSize: 600,
      overlap: 80,
      status: 'disabled',
      updatedAt: '2026-09-08 09:10:00',
      remark: '等待内容审核'
    }
  ],
  ...createDialoguePresets(),
  digital: [
    {
      id: 1,
      name: '央央',
      avatar: avatar1,
      role: '博物馆讲解员',
      knowledge: '',
      prompt: '学生问答 V1.2',
      welcome: '通用欢迎语',
      sessions: 1286,
      description: '亲切、活泼的校园博物馆数字讲解员。',
      status: 'enabled',
      updatedAt: at,
      remark: '默认数字人'
    },
    {
      id: 2,
      name: '文博老师',
      avatar: avatar2,
      role: '课堂助教',
      knowledge: '青铜文明知识库',
      prompt: '文物讲解 V1.0',
      welcome: '青铜主题欢迎语',
      sessions: 368,
      description: '沉稳专业，适用于课堂专题讲解。',
      status: 'enabled',
      updatedAt: '2026-09-10 09:20:00',
      remark: ''
    },
    {
      id: 3,
      name: '青铜小使者',
      avatar: avatar3,
      role: '历史人物',
      knowledge: '青铜文明知识库',
      prompt: '学生问答 V1.2',
      welcome: '青铜主题欢迎语',
      sessions: 0,
      description: '青铜文明专题角色，形象资产制作中。',
      status: 'disabled',
      updatedAt: '2026-09-08 14:00:00',
      remark: '未发布'
    }
  ]
}
export const languageTags = ['中文（普通话）', '中文 (粤语)', '英语']
export function orderedModelLanguages(tags: string[]) {
  const selected = new Set(
    tags.map((tag) => {
      if (tag === '普通话') return languageTags[0]
      if (tag === '粤语') return languageTags[1]
      return tag
    })
  )
  return [
    ...languageTags.filter((tag) => selected.has(tag)),
    ...[...selected].filter((tag) => !languageTags.includes(tag))
  ]
}

const modelDefaults = {
  apiKey: '',
  apiKeyConfigured: false,
  languages: languageTags,
  maxTokens: 8192,
  temperature: 0.7,
  topP: 1,
  timeout: 60,
  stream: true,
  isDefault: true,
  status: 'enabled' as const,
  remark: '',
  createdAt: '2026-11-30T00:00:00',
  updatedAt: '2026-11-30T00:00:00'
}

export const modelEndpoints = {
  chat: [{ name: '千问实时问答', value: 'wss://maas.qianwenaiapi.com/api-ws/v1/realtime' }],
  tts: [
    { name: 'MiniMax 语音合成', value: 'https://api.minimax.cn/v1/t2a_v2' },
    { name: 'MiniMax 双向流式合成', value: 'wss://api.minimax.cn/ws/v1/t2a_v2_bidi' }
  ]
}

const qwenSpeech: LlmModel = {
  ...clone(modelDefaults),
  id: 7,
  purpose: 'tts',
  name: '千问 3.1 Flash 语音合成',
  model: 'qwen-audio-3.1-tts-flash',
  provider: 'HTTPS 请求',
  baseUrl: 'https://dashscope.aliyuncs.com/api/v1/services/audio/tts/SpeechSynthesizer',
  inputCapabilities: ['文本'],
  outputCapabilities: ['音频'],
  isDefault: false,
  stream: false,
  createdAt: '2026-12-01T00:00:00',
  updatedAt: '2026-12-01T00:00:00'
}

const initialModels: LlmModel[] = [
  {
    ...clone(modelDefaults),
    id: 5,
    purpose: 'chat',
    name: '千问 Omni Flash 实时问答',
    model: 'qwen3.8-omni-flash-realtime',
    provider: 'WebSocket 实时连接',
    baseUrl: modelEndpoints.chat[0].value,
    inputCapabilities: ['文本', '音频'],
    outputCapabilities: ['文本']
  },
  {
    ...clone(modelDefaults),
    id: 6,
    purpose: 'tts',
    name: 'MiniMax 语音合成',
    model: 'speech-2.8-turbo',
    provider: 'HTTPS 请求',
    baseUrl: modelEndpoints.tts[0].value,
    inputCapabilities: ['文本'],
    outputCapabilities: ['音频']
  },
  qwenSpeech
]

for (const row of seeds.digital)
  Object.assign(row, {
    modelId: initialModels[0].id,
    knowledgeIds: seeds.knowledge
      .filter((base) => base.name === row.knowledge)
      .map((base) => base.id),
    promptId: row.id === 2 ? 2 : 1,
    promptVersion: 1,
    ageGroup: '小学高年级',
    answerLength: '适中',
    scripts: {},
    releases: [],
    publishedVersion: 0,
    changeNote: ''
  })
export interface KnowledgeTag {
  id: number
  name: string
  color: string
  remark: string
  group?: string
}

export type KnowledgeResource = {
  vectorCount?: number
  vectorVersion?: string
  vectorizedAt?: string
  assetKey?: string
  originalName?: string
  parseError?: string
  fileDescription?: string
  segments?: string[]
  faqEntries?: {
    question: string
    answer: string
    similarQuestions?: string[]
    sheet?: string
    row?: number
  }[]
  source?: string
  relatedObject?: string
  allowDisplay?: boolean
  allowDownload?: boolean
  id: number
  name: string
  type: string
  directory: string
  size: string
  status?: 'enabled' | 'disabled'
  parseStatus: string
  chunks: number
  createdAt?: string
  updatedAt: string
  parsedAt?: string
  content: string
  preview?: string
  tags?: string
  localFile?: boolean
  spreadsheetData?: Record<string, unknown>[]
}
const initialResources: KnowledgeResource[] = [
  {
    id: 2,
    name: '青铜器知识手册.docx',
    type: 'document',
    directory: 'bronze',
    size: `${Math.ceil(bronzeHandbook.bytes / 1024)} KB`,
    parseStatus: '已完成',
    chunks: bronzeHandbook.segments.length,
    segments: [...bronzeHandbook.segments],
    updatedAt: '2026-09-10 16:32',
    content: bronzeHandbook.segments.join('\n\n'),
    preview: `/knowledge-packs/${bronzeHandbook.path}`,
    tags: starterFileTags[bronzeHandbook.path].join(',')
  }
]
export const initialDirectories: {
  id: string
  label: string
  children?: { id: string; label: string }[]
}[] = [
  {
    id: 'all',
    label: '全部资源',
    children: [
      { id: 'overview', label: '基础资料' },
      { id: 'bronze', label: '青铜文明' },
      { id: 'review', label: '审核资料' },
      { id: 'media', label: '音视频素材' },
      { id: 'attachments', label: '附件' }
    ]
  }
]
for (const resource of initialResources)
  Object.assign(resource, {
    status: resource.type === 'file' ? 'disabled' : 'enabled',
    createdAt: resource.updatedAt,
    parsedAt: resource.parseStatus === '已完成' ? resource.updatedAt : '-'
  })
const initial = {
  ...seeds,
  knowledgeCategories: [] as string[],
  knowledgeCategoryOrder: [...defaultKnowledgeCategories],
  artifactCategoryOrder: [...artifactCategories],
  historyEraOrder: [...historyEras],
  subjectCategoryOrder: [...knowledgeSubjects],
  retiredKnowledgeIds: [] as number[],
  retiredKnowledgeNames: [] as string[],
  knowledgePackVersion: 0,
  dialoguePresetVersion: 1,
  modelCatalogVersion: 8,
  models: initialModels,
  tags: [] as KnowledgeTag[],
  resourcesByBase: {
    '2': clone(initialResources),
    '3': []
  } as Record<string, KnowledgeResource[]>,
  directoriesByBase: {} as Record<string, any[]>
}
const storageKey = 'museum-ai-admin-design-v1'
let saved: Partial<typeof initial> = {}
try {
  const raw = localStorage.getItem(storageKey)
  if (raw) saved = JSON.parse(raw)
} catch {
  /* local preview can run without storage */
}
// Replace the previous catalog once. Published versions keep their own dependency snapshots.
// Keep unversioned, usable models instead of resetting their IDs and credentials.
if (
  Array.isArray(saved.models) &&
  !saved.modelCatalogVersion &&
  saved.models.some((m) => m.credentialToken || m.apiKey || (m.baseUrl && m.model))
) {
  saved.models = saved.models.map((m) => ({
    ...clone(modelDefaults),
    ...m,
    purpose:
      m.purpose ||
      ((m as LlmModel & { capabilities?: string[] }).capabilities?.includes('语音合成 TTS')
        ? 'tts'
        : 'chat')
  }))
  saved.modelCatalogVersion = 1
}
const replaceCatalog = Array.isArray(saved.models) && !saved.modelCatalogVersion
if (replaceCatalog) {
  const lastId = Math.max(4, ...saved.models!.map((m) => m.id))
  saved.models = initialModels.map((m, index) => ({ ...clone(m), id: lastId + index + 1 }))
  for (const row of saved.digital ?? initial.digital) row.modelId = saved.models[0].id
  for (const base of saved.knowledge ?? []) {
    delete base.embeddingId
    base.embedding = ''
  }
  saved.modelCatalogVersion = initial.modelCatalogVersion
}
// Migrate the editable catalog independently of the immutable release snapshots.
const splitCapabilities = saved.modelCatalogVersion === 1 && Array.isArray(saved.models)
if (splitCapabilities) {
  for (const model of saved.models! as (LlmModel & { capabilities?: string[] })[]) {
    const tags = new Set(model.capabilities)
    const asr = tags.has('语音识别 ASR')
    const llm = tags.has('文本模型 LLM')
    const vision = tags.has('图像识别')
    const tts = tags.has('语音合成 TTS')
    model.inputCapabilities ??= [
      ...(llm || tts ? ['文本'] : []),
      ...(vision ? ['图像'] : []),
      ...(asr ? ['音频'] : [])
    ]
    model.outputCapabilities ??= [...(asr || llm ? ['文本'] : []), ...(tts ? ['音频'] : [])]
    delete model.capabilities
  }
  saved.modelCatalogVersion = 3
}
const renameAudio = saved.modelCatalogVersion === 2 && Array.isArray(saved.models)
if (renameAudio) {
  for (const model of saved.models!) {
    for (const key of ['inputCapabilities', 'outputCapabilities'] as const) {
      model[key] = [...new Set(model[key].map((tag) => (tag === '语音' ? '音频' : tag)))]
    }
  }
  saved.modelCatalogVersion = 3
}
const renameLanguages = saved.modelCatalogVersion === 3 && Array.isArray(saved.models)
if (renameLanguages) {
  for (const model of saved.models!) model.languages = orderedModelLanguages(model.languages ?? [])
  saved.modelCatalogVersion = 4
}
const backfillModelTimes = saved.modelCatalogVersion === 4 && Array.isArray(saved.models)
if (backfillModelTimes) {
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/
  for (const model of saved.models!) {
    if (dateOnly.test(model.updatedAt)) model.updatedAt += 'T00:00:00'
    if (!model.createdAt || dateOnly.test(model.createdAt)) {
      if (model.updatedAt) model.createdAt = model.updatedAt
      else if (model.createdAt) model.createdAt += 'T00:00:00'
    }
  }
  saved.modelCatalogVersion = 5
}
const addQwenSpeech =
  (saved.modelCatalogVersion === 5 || saved.modelCatalogVersion === 6) &&
  Array.isArray(saved.models)
if (addQwenSpeech) {
  const models = saved.models!
  if (
    !models.some(
      (m) => m.purpose === 'tts' && m.model === qwenSpeech.model && m.baseUrl === qwenSpeech.baseUrl
    )
  ) {
    const previous =
      saved.modelCatalogVersion === 6 &&
      models.find(
        (m) =>
          m.purpose === 'tts' &&
          m.name === '千问语音合成' &&
          m.model === 'qwen3-tts-flash' &&
          m.baseUrl ===
            'https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation'
      )
    if (previous) {
      Object.assign(previous, {
        name: qwenSpeech.name,
        model: qwenSpeech.model,
        baseUrl: qwenSpeech.baseUrl,
        updatedAt: new Date().toISOString()
      })
    } else {
      const id = Math.max(qwenSpeech.id - 1, ...models.map((m) => m.id || 0)) + 1
      models.push({ ...clone(qwenSpeech), id })
    }
  }
  saved.modelCatalogVersion = initial.modelCatalogVersion
}
const upgradeQwenPlus = saved.modelCatalogVersion === 7 && Array.isArray(saved.models)
if (upgradeQwenPlus) {
  for (const model of saved.models!) {
    if (model.purpose !== 'tts' || model.model !== 'qwen-audio-3.1-tts-plus') continue
    model.model = qwenSpeech.model
    if (model.name === '千问 3.1 Plus 语音合成') model.name = qwenSpeech.name
    model.updatedAt = new Date().toISOString()
  }
  saved.modelCatalogVersion = initial.modelCatalogVersion
}
const refreshDialogue = (saved.dialoguePresetVersion ?? 0) < initial.dialoguePresetVersion
if (refreshDialogue) {
  upgradeDialogueDrafts(saved, seeds)
  saved.dialoguePresetVersion = initial.dialoguePresetVersion
}
// Retain only unacknowledged browser imports.
let legacyModels = saved.models ? clone(saved.models) : undefined
export const aiState = reactive({ ...initial, ...saved, models: clone(initialModels) })
let catalogRevision = 0
let catalogScope: number | undefined

export async function loadModelCatalog(scope = catalogScope) {
  if (scope === undefined) throw new Error('请先加载模型目录')
  const { requestModelCatalog } = await import('@/api/ai-models')
  const { ownsLegacyGuideData } = await import('@/api/guide-drafts')
  let legacy = false
  try {
    legacy = !!legacyModels && ownsLegacyGuideData(scope)
  } catch {
    // Storage restrictions must not prevent database access.
  }
  const data = await requestModelCatalog({
    action: 'load',
    scope,
    legacy,
    models: legacy ? legacyModels : initialModels
  })
  if (scope === catalogScope && data.revision < catalogRevision) return
  catalogRevision = data.revision
  catalogScope = scope
  if (legacy && legacyModels) {
    legacyModels = legacyModels.filter(
      (m) => !data.allowed.includes(m.purpose || '') || data.pending.includes(m.id)
    )
    if (!legacyModels.length) legacyModels = undefined
    if (data.pending.length) {
      const { ElMessage } = await import('element-plus')
      ElMessage.warning(
        '部分旧模型或凭据未迁移，已保留浏览器副本。请用原账号核对模型 ID ' + data.pending.join('、')
      )
    }
  }
  aiState.models = data.models
}

export async function changeModel(
  action: 'save' | 'delete',
  id?: number,
  model?: Partial<LlmModel>
) {
  if (catalogScope === undefined) throw new Error('模型目录尚未加载，请刷新后重试')
  const { requestModelCatalog } = await import('@/api/ai-models')
  const data = await requestModelCatalog({
    action,
    scope: catalogScope,
    revision: catalogRevision,
    id,
    model: model && { ...model, credentialToken: undefined, maskedKey: undefined }
  })
  catalogRevision = data.revision
  aiState.models = data.models
  return aiState.models.find((m) => m.id === data.savedId)
}
const addKnowledgePacks = aiState.knowledgePackVersion < 1
const addHistoryPack = aiState.knowledgePackVersion < 3
const addArtifactTopics = aiState.knowledgePackVersion < 4
const addTimeline = aiState.knowledgePackVersion < 5
const reviseLibrary = aiState.knowledgePackVersion < 6
const simplifySubjects = aiState.knowledgePackVersion < 7
const organizeKnowledgeTags = aiState.knowledgePackVersion < 8
if (addKnowledgePacks) {
  const bronze = aiState.knowledge.find(
    (base) =>
      base.id === 2 && base.name === '青铜文明知识库' && base.theme === '青铜文明' && !base.industry
  )
  if (bronze) bronze.theme = '古代中国'
}
if (addArtifactTopics) {
  for (const base of aiState.knowledge) {
    if (base.id === 3 && base.name === '瓷器艺术草稿库' && base.theme === '瓷器艺术') {
      base.theme = artifactTheme
      base.artifactCategory ||= '陶瓷类'
    }
  }
}
type StarterFile = {
  name: string
  path: string
  bytes: number
  type: string
  directory: string
  segments: string[]
  rows?: Record<string, unknown>[]
}
function starterResource(
  file: StarterFile,
  id: number,
  theme: string,
  createdAt: string
): KnowledgeResource {
  return {
    id,
    name: file.name,
    type: file.type,
    directory: file.directory,
    size: `${Math.ceil(file.bytes / 1024)} KB`,
    status: 'enabled',
    parseStatus: '已完成',
    chunks: file.segments.length,
    segments: [...file.segments],
    content: file.segments.join('\n\n'),
    ...(file.rows ? { spreadsheetData: clone(file.rows) } : {}),
    preview: `/knowledge-packs/${file.path}`,
    source: '央博博物馆原创资料',
    tags: starterFileTags[file.path]?.join(',') ?? theme,
    updatedAt: createdAt,
    createdAt,
    parsedAt: createdAt
  }
}
function currentCategoryName(name: string): string {
  if (name === '文物') return artifactTheme
  if (name === '道德与法治' || name === '思想政治') return '政治'
  if (name === '生物学') return '生物'
  if (formerElectives.has(name)) return '综合'
  return name === '古代中国' ? historyTheme : name
}
if (simplifySubjects) {
  aiState.historyEraOrder = [...historyEras]
  const previous = aiState.knowledgeCategoryOrder
  const oldOrder = saved.subjectCategoryOrder ?? previous
  const ordered = [
    ...new Set(
      oldOrder
        .filter((name) => !formerElectives.has(name))
        .map(currentCategoryName)
        .filter((name) => knowledgeSubjects.includes(name))
    )
  ]
  const oldDefaults = [
    '语文,历史,数学,英语,科学,综合',
    '语文,数学,英语,物理,化学,生物,历史,地理,政治,科学,综合'
  ]
  if (!ordered.length || oldDefaults.includes(ordered.join())) {
    aiState.subjectCategoryOrder = [...knowledgeSubjects]
  } else {
    const missing = knowledgeSubjects.filter((name) => !ordered.includes(name))
    const last = ordered.indexOf('综合')
    ordered.splice(last < 0 ? ordered.length : last, 0, ...missing)
    aiState.subjectCategoryOrder = ordered
  }
  aiState.knowledgeCategoryOrder = [
    ...new Set([
      ...previous
        .map(currentCategoryName)
        .map((name) => (knowledgeSubjects.includes(name) ? subjectTheme : name)),
      ...defaultKnowledgeCategories
    ])
  ]
  aiState.knowledgeCategories = [
    ...new Set(
      aiState.knowledgeCategories
        .map(currentCategoryName)
        .filter(
          (name) => !knowledgeSubjects.includes(name) && !defaultKnowledgeCategories.includes(name)
        )
    )
  ]
  for (const base of aiState.knowledge) {
    const theme = currentCategoryName(typeof base.theme === 'string' ? base.theme.trim() : '')
    if (knowledgeSubjects.includes(theme)) base.theme = theme
  }
}
if (reviseLibrary) {
  const retired = aiState.knowledge.filter((base) => {
    if (base.starterPack === 'embroidery' || base.starterPack === 'primary-english') return true
    if (base.starterPack || base.id !== 1) return false
    const original = aiState.resourcesByBase[1]?.some(
      (file) => file.name === '古代中国通史导读.txt' && file.createdAt === '2026-09-11 09:20'
    )
    return (
      original ||
      base.remark === '学生端默认知识来源' ||
      (base.name === '古代中国知识库' && ['古代中国', historyTheme].includes(base.theme))
    )
  })
  for (const base of retired) {
    aiState.retiredKnowledgeIds.push(base.id)
    const originalName =
      base.starterPack === 'embroidery'
        ? '非遗_织绣技艺讲解'
        : base.starterPack === 'primary-english'
          ? 'k12教育_小学英语陪练'
          : '古代中国知识库'
    aiState.retiredKnowledgeNames.push(base.name, originalName)
    delete aiState.resourcesByBase[base.id]
    delete aiState.directoriesByBase[base.id]
  }
  aiState.knowledge = aiState.knowledge.filter((base) => !retired.includes(base))
  aiState.retiredKnowledgeIds = [...new Set(aiState.retiredKnowledgeIds)]
  aiState.retiredKnowledgeNames = [...new Set(aiState.retiredKnowledgeNames)]
  for (const base of aiState.knowledge) {
    if (base.theme === '古代中国') {
      if (base.id === 2 && base.name === '青铜文明知识库') {
        base.theme = artifactTheme
        base.artifactCategory = '金属类'
      } else {
        base.theme = historyTheme
      }
    }
    if (
      base.starterPack === 'china-history' &&
      knowledgeCategoryName(base) === artifactTheme &&
      (!base.artifactCategory || base.artifactCategory === '其他类') &&
      !base.artifactEra
    ) {
      base.theme = historyTheme
      delete base.artifactCategory
      delete base.artifactEra
    }
  }
  // Topic libraries share the bundled originals. Each gets independent editable index records.
  const allFiles: StarterFile[] = [
    ...starterPacks.flatMap<StarterFile>((pack) => pack.files),
    ...topicFiles,
    ...legacyTextileFiles,
    { ...bronzeHandbook, name: '青铜器知识手册.docx', type: 'document', directory: 'rag' }
  ]
  const filesByPath = new Map(allFiles.map((file) => [file.path, file]))
  // Upgrade only untouched copies of v4 documents. Edited, moved, replaced or deleted files stay as saved.
  const oldFiles: Record<string, string[]> = {
    'artifact-metal': ['bronze/bronze-handbook.docx', 'china-history/04-qin-han.docx'],
    'artifact-ceramics': ['china-history/07-song-yuan.docx'],
    'artifact-jade': ['china-history/02-prehistory.docx'],
    'artifact-textiles': legacyTextileFiles.map((file) => file.path)
  }
  for (const topic of artifactTopics) {
    const previousPaths = oldFiles[topic.key]
    if (!previousPaths) continue
    const base = aiState.knowledge.find((entry) => entry.starterPack === topic.key)
    if (
      !base ||
      knowledgeCategoryName(base) !== artifactTheme ||
      base.artifactCategory !== topic.artifactCategory
    )
      continue
    const resources = aiState.resourcesByBase[base.id]
    if (!resources) continue
    const originalDate = '2026-12-03T00:00:00+08:00'
    let replacedTextile = false
    let revised = false
    for (const [index, oldPath] of previousPaths.entries()) {
      if (topic.paths.includes(oldPath)) continue
      const file = filesByPath.get(oldPath)
      const position = resources.findIndex((entry) => entry.id === index + 1)
      if (!file || position === -1) continue
      const original = {
        ...starterResource(file, index + 1, artifactTheme, originalDate),
        tags: artifactTheme
      }
      const current = resources[position]
      if (
        Object.keys(current).length !== Object.keys(original).length ||
        !Object.entries(original).every(
          ([key, value]) =>
            JSON.stringify(current[key as keyof KnowledgeResource]) === JSON.stringify(value)
        )
      )
        continue
      const isTextile = topic.key === 'artifact-textiles'
      const nextFile = filesByPath.get(topic.paths[isTextile ? 0 : index])
      if (!nextFile) continue
      if (isTextile && replacedTextile) resources.splice(position, 1)
      else resources[position] = starterResource(nextFile, current.id, artifactTheme, originalDate)
      if (isTextile) replacedTextile = true
      revised = true
    }
    if (revised) {
      base.documents = resources.length
      base.chunks = resources.reduce((sum, file) => sum + (file.chunks || 0), 0)
    }
    if (
      topic.key === 'artifact-textiles' &&
      revised &&
      resources.every((file) => file.preview === '/knowledge-packs/' + topic.paths[0])
    ) {
      if (base.name === '织物纹样与工艺知识库') base.name = topic.name
      if (base.description === '以云锦、缂丝与苏绣为例，结合工艺对照表辨别织与绣。') {
        base.description = topic.description
      }
      if (!base.artifactEra) base.artifactEra = topic.artifactEra
    }
  }
  const topics = [
    ...artifactTopics.map((topic) => ({ ...topic, theme: artifactTheme })),
    ...historyTopics.map((topic) => ({ ...topic, theme: historyTheme }))
  ].map(({ paths, ...topic }) => ({
    ...topic,
    files: paths.map((path) => {
      const file = filesByPath.get(path)
      if (!file) throw new Error(`缺少专题资料：${path}`)
      return file
    })
  }))
  // Include directory and resource records when allocating IDs in older local catalogs.
  let id = Math.max(
    0,
    ...aiState.retiredKnowledgeIds,
    ...aiState.knowledge.map((base) => base.id),
    ...Object.keys(aiState.resourcesByBase).map(Number).filter(Number.isFinite),
    ...Object.keys(aiState.directoriesByBase).map(Number).filter(Number.isFinite)
  )
  const previousPacks = addHistoryPack ? starterPacks : []
  const newTopics = topics.filter(
    (topic) =>
      addArtifactTopics ||
      (addTimeline && (topic.key === 'artifact-bone' || topic.theme === historyTheme))
  )
  for (const pack of [...previousPacks, ...newTopics]) {
    if (aiState.knowledge.some((base) => base.starterPack === pack.key)) continue
    id += 1
    const { key, files, ...fields } = pack
    const createdAt = '2026-12-03T00:00:00+08:00'
    const resources = files.map((file, index) =>
      starterResource(file, index + 1, pack.theme, createdAt)
    )
    aiState.knowledge.push({
      ...fields,
      id,
      name: aiState.knowledge.some((base) => base.name === fields.name)
        ? `${fields.name}（央博示例）`
        : fields.name,
      starterPack: key,
      documents: resources.length,
      chunks: resources.reduce((total, file) => total + file.chunks, 0),
      chunkSize: 800,
      overlap: 120,
      embedding: '',
      status: 'enabled',
      updatedAt: createdAt
    })
    aiState.resourcesByBase[id] = resources
    aiState.directoriesByBase[id] = [
      {
        id: 'all',
        label: '全部资源',
        children: [
          { id: 'rag', label: '01_RAG文件' },
          { id: 'faq', label: '02_FAQ问答库' }
        ]
      }
    ]
  }
}
const attachBronzeHandbook = aiState.knowledgePackVersion < 2
if (attachBronzeHandbook) {
  for (const baseId of ['1', '2']) {
    const original = aiState.resourcesByBase[baseId]?.find(
      (file) =>
        file.id === 2 &&
        file.name === '青铜器知识手册.docx' &&
        file.type === 'document' &&
        !file.assetKey &&
        !file.localFile &&
        !file.preview &&
        file.content === '已提取文档正文、标题层级和图片说明。'
    )
    if (!original) continue
    Object.assign(original, {
      preview: `/knowledge-packs/${bronzeHandbook.path}`,
      content: bronzeHandbook.segments.join('\n\n'),
      segments: bronzeHandbook.segments,
      chunks: bronzeHandbook.segments.length,
      size: `${Math.ceil(bronzeHandbook.bytes / 1024)} KB`
    })
  }
}
if (simplifySubjects) {
  const bronze = aiState.knowledge.find((base) => base.id === 2 && base.name === '青铜文明知识库')
  const files = bronze && aiState.resourcesByBase[bronze.id]
  if (bronze && files) {
    const index = files.findIndex(
      (file) =>
        file.id === 4 &&
        file.type === 'image' &&
        file.name === '后母戊鼎.jpg' &&
        file.directory === 'bronze' &&
        file.updatedAt === '2026-09-09 11:18' &&
        file.content === 'OCR 与图片描述：后母戊鼎器形厚重，纹饰精美。' &&
        !file.assetKey &&
        !file.localFile &&
        file.preview === cover1
    )
    if (index >= 0) files.splice(index, 1)
    bronze.documents = files.length
    bronze.chunks = files.reduce((count, file) => count + (file.chunks || 0), 0)
  }
}
if (organizeKnowledgeTags) {
  const originals = new Map<string, Pick<StarterFile, 'path' | 'segments'>>(
    [...starterPacks.flatMap((pack) => pack.files), ...topicFiles, bronzeHandbook].map(
      (file) => [`/knowledge-packs/${file.path}`, file] as const
    )
  )
  const artifactLabels = new Set([artifactTheme, '文物'])
  const historyLabels = new Set([historyTheme, '古代中国'])
  const oldThemes = new Set([...artifactLabels, ...historyLabels])
  const historicTimelinePaths = new Set(historyTopics.flatMap((topic) => topic.paths))
  // The original general history pack was also distributed under the artifact category.
  const oldHistoryPackPaths = new Set(
    starterPacks.flatMap((pack) => pack.files.map((file) => file.path))
  )
  const customizedThemes = new Set(
    aiState.tags
      .filter(
        (tag) => oldThemes.has(tag.name) && (tag.group || tag.remark || tag.color !== '#409eff')
      )
      .map((tag) => tag.name)
  )
  const used = new Set<string>()
  for (const resource of Object.values(aiState.resourcesByBase).flat()) {
    const file = originals.get(resource.preview || '')
    const contentTags = file && starterFileTags[file.path]
    let names = (resource.tags || '').split(',').filter(Boolean)
    if (
      file &&
      contentTags &&
      !resource.assetKey &&
      !resource.localFile &&
      resource.content === file.segments.join('\n\n')
    ) {
      const legacyLabels = oldHistoryPackPaths.has(file.path)
        ? oldThemes
        : historicTimelinePaths.has(file.path)
          ? historyLabels
          : artifactLabels
      const isOriginalTag = (name: string) =>
        legacyLabels.has(name) || (file.path === bronzeHandbook.path && name === '青铜器')
      if (names.some(isOriginalTag)) {
        names = [
          ...new Set([
            ...contentTags,
            ...names.filter((name) => !isOriginalTag(name) || customizedThemes.has(name))
          ])
        ]
        resource.tags = names.join(',')
      }
    }
    for (const name of names) used.add(name)
  }

  const oldAutoTags = new Set([...oldThemes, '非遗织绣', '小学英语', '文传广电', '教育行业'])
  aiState.tags = aiState.tags.filter((tag) => {
    if (used.has(tag.name) || tag.group) return true
    if (
      tag.id === 2 &&
      tag.name === '学生适读' &&
      tag.color === '#9333ea' &&
      tag.remark === '适读内容分类'
    )
      return false
    if (tag.id === 3 && tag.name === '历史' && tag.color === '#16a34a' && !tag.remark) return false
    if (
      tag.id === 1 &&
      tag.name === '青铜器' &&
      tag.color === '#2563eb' &&
      tag.remark === '青铜专题'
    )
      return false
    return !(oldAutoTags.has(tag.name) && tag.color === '#409eff' && !tag.remark)
  })
  let nextId = Math.max(0, ...aiState.tags.map((tag) => tag.id)) + 1
  for (const [group, { color, labels }] of Object.entries(curatedTagGroups)) {
    for (const [name, remark] of Object.entries(labels)) {
      if (!used.has(name)) continue
      const existing = aiState.tags.find((tag) => tag.name === name)
      if (existing) {
        existing.group ??= group
        if (!existing.remark || (name === '青铜器' && existing.remark === '青铜专题'))
          existing.remark = remark
      } else {
        aiState.tags.push({ id: nextId++, name, color, remark, group })
      }
    }
  }
  aiState.knowledgePackVersion = 8
}
for (const resource of Object.values(aiState.resourcesByBase).flat())
  for (const name of resource.tags?.split(',').filter(Boolean) || [])
    if (!aiState.tags.some((t) => t.name === name))
      aiState.tags.push({
        id: Math.max(0, ...aiState.tags.map((t) => t.id)) + 1,
        name,
        color: '#409eff',
        remark: ''
      })
const knowledgeKeys = [
  'knowledge',
  'knowledgeCategories',
  'knowledgeCategoryOrder',
  'artifactCategoryOrder',
  'historyEraOrder',
  'subjectCategoryOrder',
  'retiredKnowledgeIds',
  'retiredKnowledgeNames',
  'knowledgePackVersion',
  'tags',
  'resourcesByBase',
  'directoriesByBase'
] as const
function knowledgeSnapshot() {
  return Object.fromEntries(knowledgeKeys.map((key) => [key, aiState[key]]))
}
const legacyKnowledge = JSON.parse(JSON.stringify(knowledgeSnapshot()))
let library:
  | ReturnType<typeof import('@/api/admin-data').recordStore<Record<string, unknown>>>
  | undefined
let lastKnowledge = ''
let inflight = Promise.resolve()
let libraryAccount = ''
let libraryScope = 0
let libraryWritable = false
export async function refreshKnowledge() {
  if (!libraryAccount) return
  await inflight.catch(() => {})
  await loadKnowledge(libraryAccount, libraryScope, libraryWritable, true)
}
export async function loadKnowledge(
  account: string,
  scope: number,
  write: boolean,
  refresh = false
) {
  if (!refresh && libraryAccount === account && libraryWritable === write) return
  const { recordStore } = await import('@/api/admin-data')
  const { ownsLegacyGuideData } = await import('@/api/guide-drafts')
  const remote = recordStore<Record<string, unknown>>('knowledge')
  let owns = false
  try {
    owns = ownsLegacyGuideData(scope)
  } catch {
    /* database-only mode */
  }
  const seed = owns
    ? legacyKnowledge
    : Object.fromEntries(knowledgeKeys.map((k) => [k, initial[k]]))
  let snapshot = await remote.load(seed, false)
  if (write && !remote.previous()) {
    if (owns) {
      const keys = Object.values(
        legacyKnowledge.resourcesByBase as Record<string, KnowledgeResource[]>
      )
        .flat()
        .map((r) => r.assetKey)
        .filter((k): k is string => !!k)
      if (keys.length) {
        const { migrateKnowledgeAssets } = await import('../knowledge/knowledge-documents')
        await migrateKnowledgeAssets(keys)
      }
    }
    snapshot = await remote.load(seed, true)
  }
  for (const k of knowledgeKeys)
    if (Object.hasOwn(snapshot, k)) Object.assign(aiState, { [k]: snapshot[k] })
  lastKnowledge = JSON.stringify(knowledgeSnapshot())
  library = write ? remote : undefined
  libraryAccount = account
  libraryScope = scope
  libraryWritable = write
  inflight = Promise.resolve()
}
export function persistAiState() {
  if (!library) return Promise.resolve()
  const snapshot = knowledgeSnapshot()
  const json = JSON.stringify(snapshot)
  if (lastKnowledge === json) return inflight
  lastKnowledge = json
  inflight = library.save(snapshot).catch((error) => {
    if (lastKnowledge === json) lastKnowledge = ''
    throw error
  })
  return inflight
}

function persistLegacyState() {
  localStorage.setItem(
    storageKey,
    JSON.stringify({ ...aiState, ...legacyKnowledge, models: legacyModels }, (key, value) =>
      key === 'apiKey'
        ? undefined
        : typeof value === 'string' && value.startsWith('blob:')
          ? ''
          : value
    )
  )
}
export const knowledgeTagGroups = computed(() => {
  const groups = new Map<string, KnowledgeTag[]>(
    Object.keys(curatedTagGroups).map((group) => [group, []])
  )
  groups.set('自定义', [])
  for (const tag of aiState.tags) {
    const group = tag.group && groups.has(tag.group) ? tag.group : '自定义'
    groups.get(group)!.push(tag)
  }
  return Array.from(groups, ([label, tags]) => ({ label, tags })).filter(
    (group) => group.tags.length
  )
})
export function knowledgeCategoryName(row: ConfigRow): string {
  const name = typeof row.theme === 'string' ? row.theme.trim() : ''
  return currentCategoryName(name)
}
export async function createKnowledgeCategory(rawName: string) {
  const name = rawName.trim()
  if (!name) throw new Error('请输入目录名称')
  if (['全部', '全部分类', '未分组', '文物', '古代中国'].includes(name))
    throw new Error('该名称已用于系统分类，请更换名称')
  if (
    defaultKnowledgeCategories.includes(name) ||
    knowledgeSubjects.includes(currentCategoryName(name)) ||
    aiState.knowledgeCategories.some((category) => category.trim() === name) ||
    aiState.knowledge.some((base) => knowledgeCategoryName(base) === name)
  ) {
    throw new Error('目录名称已存在')
  }
  aiState.knowledgeCategories.push(name)
  try {
    await persistAiState()
  } catch {
    aiState.knowledgeCategories.pop()
    throw new Error('目录保存失败，请刷新数据后重试')
  }
  return name
}
watch(
  aiState,
  () => {
    try {
      persistLegacyState()
    } catch {
      /* quota/private mode: keep current session */
    }
  },
  {
    deep: true,
    immediate:
      refreshDialogue ||
      organizeKnowledgeTags ||
      replaceCatalog ||
      backfillModelTimes ||
      addQwenSpeech ||
      upgradeQwenPlus
  }
)
watch(
  knowledgeSnapshot,
  () => {
    void persistAiState().catch(() => {})
  },
  { deep: true }
)
export function clearRetiredKnowledgeReferences(draft: Record<string, any>) {
  const retiredIds = aiState.retiredKnowledgeIds
  const isRetired = (id: unknown) => retiredIds.includes(Number(id))
  if (Array.isArray(draft.knowledgeIds) && draft.knowledgeIds.some(isRetired)) {
    draft.knowledgeIds = draft.knowledgeIds.filter((id: number) => !isRetired(id))
  }
  if (isRetired(draft.knowledgeId)) delete draft.knowledgeId
  if (
    aiState.retiredKnowledgeNames.includes(draft.knowledge) &&
    !aiState.knowledge.some((base) => base.name === draft.knowledge)
  ) {
    draft.knowledge = ''
  }
}
aiState.digital.forEach(clearRetiredKnowledgeReferences)

export function promptRelease(id: number, version?: number) {
  const prompt = aiState.prompt.find((p) => p.id === id)
  return prompt?.releases?.find(
    (r: Release) => r.version === (version || prompt.publishedVersion)
  ) as Release | undefined
}
export function resolveScript(digital: Record<string, any>, event: string): ConfigRow | undefined {
  const explicit = digital.scripts?.[event]
  if (explicit)
    return aiState.script.find(
      (s) =>
        s.id === explicit &&
        s.status === 'enabled' &&
        s.event === event &&
        (s.scope === 'global' || s.digitalId === digital.id)
    )
  return (
    aiState.script.find(
      (s) =>
        s.status === 'enabled' &&
        s.event === event &&
        s.scope === 'digital' &&
        s.digitalId === digital.id
    ) ||
    aiState.script.find((s) => s.status === 'enabled' && s.event === event && s.scope === 'global')
  )
}
export function digitalIssues(digital: Record<string, any>): string[] {
  const issues: string[] = []
  if (digital.archived) issues.push('归档数字人需先恢复后发布')
  if (!digital.name?.trim()) issues.push('填写数字人名称')
  if (!digital.role) issues.push('选择角色类型')
  const selectedModel = aiState.models.find((m) => m.id === digital.modelId)
  if (
    selectedModel &&
    (!selectedModel.model?.trim() || !/^(https?|wss?):\/\//.test(selectedModel.baseUrl))
  )
    issues.push('模型标识或服务地址无效')
  if (
    !aiState.models.some(
      (m) => m.id === digital.modelId && m.status === 'enabled' && m.purpose === 'chat'
    )
  )
    issues.push('选择已启用的对话模型')
  if (
    !aiState.prompt.some((p) => p.id === digital.promptId && p.status === 'enabled') ||
    !promptRelease(digital.promptId, digital.promptVersion)
  )
    issues.push('选择已发布且启用的提示词版本')
  for (const event of scriptEvents)
    if ((!event.optional || digital.scripts?.[event.key]) && !resolveScript(digital, event.key))
      issues.push('缺少有效话术：' + event.label)
  return issues
}
export function digitalConfig(row: Record<string, any>) {
  const keys = [
    'id',
    'name',
    'avatar',
    'role',
    'description',
    'modelId',
    'knowledgeIds',
    'promptId',
    'promptVersion',
    'ageGroup',
    'answerLength',
    'scripts',
    'remark'
  ]
  return Object.fromEntries(keys.map((key) => [key, clone(row[key] ?? null)]))
}
export function publicModel(model: Partial<LlmModel>) {
  const metadata = { ...model }
  delete metadata.apiKey
  delete metadata.credentialToken
  delete metadata.maskedKey
  return metadata
}
export function digitalDependencies(row: Record<string, any>): Record<string, any> {
  const model = clone(publicModel(aiState.models.find((m) => m.id === row.modelId) || {}))
  return {
    model,
    prompt: clone(promptRelease(row.promptId, row.promptVersion) || null),
    knowledge: clone(aiState.knowledge.filter((k) => (row.knowledgeIds || []).includes(k.id))),
    scripts: Object.fromEntries(
      scriptEvents.map((e) => [e.key, clone(resolveScript(row, e.key) || null)])
    )
  }
}
export function publishDigital(row: ConfigRow, note: string): Release {
  const issues = digitalIssues(row)
  if (issues.length) throw new Error(issues.join('；'))
  const release: Release = {
    version: Math.max(0, ...(row.releases || []).map((r: Release) => r.version)) + 1,
    at: new Date().toISOString(),
    note: note.trim() || '发布配置',
    config: digitalConfig(row),
    resolved: digitalDependencies(row)
  }
  row.releases ??= []
  row.releases.unshift(release)
  row.publishedVersion = release.version
  row.updatedAt = release.at
  return release
}
export const referenceProviders: ((kind: string, id: number) => string[])[] = []
export function references(kind: string, id: number): string[] {
  const refs: string[] = referenceProviders.flatMap((provider) => provider(kind, id))
  for (const digital of aiState.digital) {
    const configs = [
      digital,
      ...(digital.releases || [])
        .filter((r: Release) => r.version === digital.publishedVersion)
        .map((r: Release) => r.config)
    ]
    const matches = configs.some((c) =>
      kind === 'model'
        ? c.modelId === id
        : kind === 'prompt'
          ? c.promptId === id
          : kind === 'script' && Object.values(c.scripts || {}).includes(id)
    )
    const inherited =
      kind === 'script' &&
      (scriptEvents.some((e) => resolveScript(digital, e.key)?.id === id) ||
        (digital.releases || []).some(
          (r: Release) =>
            r.version === digital.publishedVersion &&
            Object.values(r.resolved.scripts || {}).some((v: any) => v?.id === id)
        ))
    if (matches || inherited) refs.push(digital.name)
  }
  if (kind === 'model')
    for (const base of aiState.knowledge)
      if (base.embeddingId === id) refs.push('知识库：' + base.name)
  return [...new Set(refs)]
}
