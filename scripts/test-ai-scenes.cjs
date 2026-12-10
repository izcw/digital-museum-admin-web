const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const ts = require('typescript')
const values = new Map()
function storageFor(values) {
  return { getItem: (k) => values.get(k) || null, setItem: (k, v) => values.set(k, v) }
}
const localStorage = storageFor(values)
const sharedCache = {}
function load(name, cache = sharedCache, storage = localStorage) {
  if (cache[name]) return cache[name]
  const source = fs.readFileSync(
    path.join(__dirname, '../src/views/ai/shared', name + '.ts'),
    'utf8'
  )
  const code = ts.transpileModule(
    source.replaceAll('import.meta.env.BASE_URL', JSON.stringify('/')),
    {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
    }
  ).outputText
  const mod = { exports: {} }
  cache[name] = mod.exports
  new Function('require', 'module', 'exports', 'localStorage', code)(
    (id) => {
      if (id.startsWith('@/assets/')) return { default: id }
      if (!id.startsWith('.')) return require(id)
      const target = path.join(path.dirname(name), id)
      if (id.endsWith('.json')) {
        const json = require(path.resolve(__dirname, '../src/views/ai/shared', target))
        return { ...json, default: json }
      }
      return load(target, cache, storage)
    },
    mod,
    mod.exports,
    storage
  )
  return mod.exports
}
const { aiState, references } = load('ai-store')
const {
  sceneState,
  setDefaultGuide,
  sceneIssues,
  releaseScenes,
  migrateSceneData,
  publishGuide,
  guideConfiguration,
  guideVoiceBindings,
  guideConfigurationIssues,
  resolveGuideRelease
} = load('scene-store')
assert.equal(sceneState.scenes.length, 3)
assert.equal(sceneState.identities[0].name, '阿央')
assert.ok(sceneState.scenes.every((scene) => scene.defaultDigitalId === 'zhi-jin'))
assert.equal(resolveGuideRelease('zhi-jin', 'school-a'), undefined)
assert.ok(sceneIssues(sceneState.scenes[0]).some((x) => x.includes('尚未发布')))
publishGuide('zhi-jin', 'all', [], '首个数字人版本')
assert.deepEqual(
  sceneState.scenes.flatMap((s) => sceneIssues(s)),
  []
)
assert.throws(() => releaseScenes(''), /发布说明/)
aiState.models[0].apiKey = 'test-secret-do-not-persist'
const first = releaseScenes('初始场景')
assert.equal(first.version, 1)
assert.ok(!JSON.stringify(first).includes('test-secret-do-not-persist'))
const frozen = JSON.stringify(first)
sceneState.identities[0].name = '草稿变更'
aiState.models[0].name = '模型草稿变更'
sceneState.templates[0].content = '新模板'
assert.equal(JSON.stringify(first), frozen)
assert.ok(references('model', aiState.models[0].id).some((x) => x.includes('应用场景')))
const scene = sceneState.scenes[0]
scene.external = true
assert.ok(sceneIssues(scene).some((x) => x.includes('可信来源')))
sceneState.sources.push({ id: 'a', name: '资料站', url: 'https://example.org', enabled: true })
scene.sourceIds = ['a']
assert.deepEqual(sceneIssues(scene), [])
sceneState.sources[0].url = 'javascript:alert(1)'
assert.throws(() => releaseScenes('无效来源'), /HTTPS/)
sceneState.sources[0].url = 'https://example.org'
scene.scripts.timeout = 9999
assert.ok(sceneIssues(scene).some((x) => x.includes('话术')))
delete scene.scripts.timeout
sceneState.narrations.push({ id: 'draft', reviewed: false })
const second = releaseScenes('二次发布')
assert.equal(second.version, 2)
assert.equal(second.snapshot.narrations.length, 0)
assert.equal(JSON.stringify(first), frozen)
console.log('AI scene validation, references, immutable releases and secret exclusion passed')
const migrated = migrateSceneData({
  identity: { name: '旧角色', role: '讲解员', voice: '原音色' },
  scenes: [{ id: 'home' }]
})
assert.equal(migrated.identities.find((guide) => guide.id === 'guide-default').name, '旧角色')
assert.deepEqual(migrated.scenes[0].digitalIds, ['zhi-jin'])
assert.equal(migrated.scenes[0].defaultDigitalId, 'zhi-jin')
sceneState.identities.push({ ...sceneState.identities[0], id: 'second', name: '第二位讲解员' })
scene.digitalIds.push('second')
scene.defaultDigitalId = 'second'
publishGuide('second', 'all', [], '第二位数字人')
assert.deepEqual(sceneIssues(scene), [])
const multi = releaseScenes('多数字人发布')
assert.equal(multi.snapshot.identities.length, 2)
const secondGuide = sceneState.identities.find((guide) => guide.id === 'second')
secondGuide.voice = '新音色'
assert.notEqual(
  multi.snapshot.identities.find((guide) => guide.id === 'second').voice,
  secondGuide.voice
)
secondGuide.enabled = false
assert.ok(sceneIssues(scene).some((x) => x.includes('停用')))
secondGuide.enabled = true
scene.digitalIds = ['zhi-jin']
assert.ok(sceneIssues(scene).some((x) => x.includes('默认数字人')))
scene.digitalIds = []
assert.ok(sceneIssues(scene).some((x) => x.includes('至少选择')))
console.log('Multi-guide selection, default validation, migration and snapshots passed')
const publicVersion = resolveGuideRelease('zhi-jin', 'school-b')
sceneState.identities[0].name = '学校 A 定制'
assert.notEqual(resolveGuideRelease('zhi-jin', 'school-b').snapshot.name, '学校 A 定制')
assert.throws(() => publishGuide('zhi-jin', 'schools', [], '缺少范围'), /学校/)
const schoolVersion = publishGuide(
  'zhi-jin',
  'schools',
  [{ id: 'school-a', name: 'A 学校' }],
  '学校定制'
)
assert.equal(resolveGuideRelease('zhi-jin', 'school-a').version, schoolVersion.version)
assert.equal(resolveGuideRelease('zhi-jin', 'school-b').version, publicVersion.version)
publishGuide('zhi-jin', 'all', [], '更新通用版本')
assert.equal(resolveGuideRelease('zhi-jin', 'school-a').version, schoolVersion.version)
sceneState.withdrawnGuideReleases.push(schoolVersion.id)
assert.equal(resolveGuideRelease('zhi-jin', 'school-a'), undefined)
assert.ok(resolveGuideRelease('zhi-jin', 'school-b'))
const savedDraft = migrateSceneData({
  identities: sceneState.identities,
  scenes: sceneState.scenes
})
assert.equal(savedDraft.guideReleases.length, 0, 'old drafts must not be auto-published')
console.log(
  'School publication: draft isolation, school precedence, withdrawal and migration passed'
)
const configA = guideConfiguration('zhi-jin')
const configB = guideConfiguration('second')
const originalB = JSON.stringify(configB)
const speechModel = aiState.models.find((m) => m.purpose === 'tts')
configA.speech = { modelId: speechModel.id, voiceId: '', voiceName: '', language: '' }
assert.ok(guideConfigurationIssues('zhi-jin').some((issue) => issue.includes('音色')))
Object.assign(configA.speech, {
  voiceId: 'voice-a',
  voiceName: '讲解女声',
  language: 'Chinese,Yue'
})
assert.ok(references('model', speechModel.id).some((s) => s.startsWith('数字人：')))
configA.scenes[0].historyTurns = 12
configA.templates[0].content = 'A 的独立模板'
assert.equal(JSON.stringify(configB), originalB, 'guide configs cannot share mutable objects')
const isolated = publishGuide('zhi-jin', 'all', [], '独立配置')
const immutable = JSON.stringify(isolated)
assert.equal(isolated.configuration.speech.voiceId, 'voice-a')
const publishedTts = isolated.dependencies.models.find((model) => model.id === speechModel.id)
assert.ok(publishedTts && !('credentialToken' in publishedTts) && !('apiKey' in publishedTts))
configA.speech.voiceId = 'voice-b'
configA.scenes[0].historyTurns = 15
configA.templates[0].content = '未发布修改'
assert.equal(JSON.stringify(isolated), immutable)
sceneState.guideDeviceCodes['zhi-jin'] = 'KIOSK-1'
const machineRelease = publishGuide('zhi-jin', 'all', [], '沿用原机器编号')
assert.equal(resolveGuideRelease('zhi-jin', 'school-b', 'KIOSK-1').id, machineRelease.id)
assert.equal(resolveGuideRelease('zhi-jin', 'school-b', 'KIOSK-2'), undefined)
configA.usageScope = { kind: 'school', schools: [{ id: 'school-b', name: '学校 B' }] }
const restricted = publishGuide('zhi-jin', 'all', [], '指定学校')
assert.equal(resolveGuideRelease('zhi-jin', 'school-b').id, restricted.id)
assert.equal(resolveGuideRelease('zhi-jin', 'school-c'), undefined)
assert.deepEqual(machineRelease.configuration.usageScope.codes, ['KIOSK-1'])
configA.scenes[0].modelId = 999999
assert.ok(guideConfigurationIssues('zhi-jin').length)
assert.throws(() => publishGuide('zhi-jin', 'all', [], '错误模型'), /模型/)
assert.equal(JSON.stringify(configB), originalB)
assert.ok(references('model', configB.scenes[0].modelId).some((x) => x.startsWith('数字人：')))
console.log(
  'Independent guide configuration, publication snapshots and reference validation passed'
)
const publishedAvatar = isolated.snapshot.avatar
sceneState.identities[0].avatar = 'data:image/png;base64,draft-avatar'
assert.equal(
  isolated.snapshot.avatar,
  publishedAvatar,
  'editing avatar cannot change a published version'
)
assert.ok(
  migrateSceneData({ identity: { name: '旧数字人' }, scenes: [] }).identities[0].avatar,
  'old guides receive a fallback avatar'
)
console.log('Guide avatar migration and publication isolation passed')

const contemporaryGuides = [
  ['xing-fan', '星帆'],
  ['zhi-jin', '阿央'],
  ['zhi-wei', '知微']
]
const newGuides = [
  ['mo-zhu', '墨竹'],
  ['qing-he', '青禾'],
  ...contemporaryGuides,
  ['shu-heng', '王维'],
  ['ying-lan', '映岚']
]
const existingLibrary = migrateSceneData({
  sampleGuidesAdded: true,
  identities: [{ id: 'custom-guide', name: '我的讲解员' }],
  scenes: []
})
const freshLibrary = migrateSceneData({})
for (const [id, name] of newGuides) {
  for (const library of [freshLibrary, existingLibrary]) {
    const matches = library.identities.filter((guide) => guide.id === id)
    assert.equal(matches.length, 1)
    assert.equal(matches[0].name, name)
    const portrait = id === 'zhi-jin' ? 'a-yang' : id
    assert.equal(matches[0].avatar, '/digital-human/' + portrait + '.png')
    assert.ok(fs.existsSync(path.join(__dirname, '../public', matches[0].avatar)))
  }
}
existingLibrary.identities = existingLibrary.identities.filter((guide) => guide.id !== 'mo-zhu')
assert.deepEqual(
  migrateSceneData(existingLibrary).identities.map((guide) => guide.id),
  ['zhi-jin', 'custom-guide', 'qing-he', 'xing-fan', 'zhi-wei', 'li-bai', 'shu-heng', 'ying-lan']
)
const upgradedLibrary = migrateSceneData({
  guideCatalogVersion: 2,
  sampleGuidesAdded: true,
  identities: [{ id: 'qing-he', name: '青禾老师' }],
  scenes: []
})
assert.deepEqual(
  upgradedLibrary.identities.map((guide) => guide.name),
  ['阿央', '青禾老师', '星帆', '知微', '李白', '王维', '映岚']
)
const replacedDefault = migrateSceneData({
  guideCatalogVersion: 3,
  sampleGuidesAdded: true,
  identities: [
    { id: 'guide-default', name: '小央' },
    { id: 'zhi-jin', name: '织锦', rate: 1.2 },
    { id: 'qing-he', name: '青禾' }
  ],
  scenes: [
    { defaultDigitalId: 'guide-default', digitalIds: ['guide-default', 'zhi-jin'] },
    { defaultDigitalId: 'qing-he', digitalIds: ['qing-he', 'guide-default'] }
  ]
})
assert.deepEqual(
  replacedDefault.identities.map((guide) => guide.name),
  ['阿央', '青禾', '李白', '王维', '映岚']
)
assert.equal(replacedDefault.identities[0].rate, 1.2)
assert.deepEqual(
  replacedDefault.scenes.map((scene) => scene.defaultDigitalId),
  ['zhi-jin', 'qing-he']
)
assert.deepEqual(
  replacedDefault.scenes.map((scene) => scene.digitalIds),
  [['zhi-jin'], ['qing-he', 'zhi-jin']]
)
assert.deepEqual(migrateSceneData(replacedDefault), replacedDefault)
const renamedLibrary = migrateSceneData({
  ...replacedDefault,
  guideCatalogVersion: 4,
  identities: [{ ...replacedDefault.identities[0], name: '锦央' }]
})
assert.equal(renamedLibrary.identities[0].name, '阿央')
assert.equal(renamedLibrary.identities[0].rate, 1.2)
const oldPoet = { id: 'du-fu', name: '杜甫', avatar: '/digital-human/du-fu.webp', rate: 1.25 }
const poetLibrary = migrateSceneData({
  guideCatalogVersion: 5,
  sampleGuidesAdded: true,
  identities: [oldPoet],
  scenes: [],
  guideReleases: [{ guideId: 'du-fu', snapshot: { ...oldPoet } }]
})
assert.deepEqual(
  poetLibrary.identities.map((g) => [g.name, g.avatar]),
  [
    ['杜甫', '/digital-human/du-fu.png'],
    ['李白', '/digital-human/li-bai.png'],
    ['王维', '/digital-human/shu-heng.png'],
    ['映岚', '/digital-human/ying-lan.png']
  ]
)
assert.equal(poetLibrary.identities[0].rate, oldPoet.rate)
assert.deepEqual(poetLibrary.guideReleases[0].snapshot, oldPoet)
assert.deepEqual(migrateSceneData(poetLibrary), poetLibrary)
const oldAyang = { id: 'zhi-jin', name: '阿央', avatar: '/digital-human/zhi-jin.png' }
const ayangLibrary = migrateSceneData({
  guideCatalogVersion: 6,
  sampleGuidesAdded: true,
  identities: [oldAyang],
  scenes: [],
  guideReleases: [{ guideId: oldAyang.id, snapshot: { ...oldAyang } }]
})
assert.deepEqual(ayangLibrary.identities[0], {
  ...oldAyang,
  avatar: '/digital-human/a-yang.png',
  role: freshLibrary.identities.find((guide) => guide.name === '阿央').role
})
assert.deepEqual(ayangLibrary.guideReleases[0].snapshot, oldAyang)
const uploadedAvatar = '/guide-runtime/assets/' + '1'.repeat(64)
assert.equal(
  migrateSceneData({
    guideCatalogVersion: 6,
    identities: [{ ...oldAyang, avatar: uploadedAvatar }]
  }).identities.find((guide) => guide.id === oldAyang.id).avatar,
  uploadedAvatar
)
ayangLibrary.identities[0].avatar = 'custom-portrait.png'
assert.deepEqual(migrateSceneData(ayangLibrary), ayangLibrary)
const v7Library = migrateSceneData({
  guideCatalogVersion: 7,
  sampleGuidesAdded: true,
  identities: [oldAyang]
})
assert.deepEqual(
  v7Library.identities.map((guide) => guide.id),
  ['zhi-jin', 'shu-heng', 'ying-lan']
)
assert.deepEqual(
  v7Library.identities.slice(1).map((guide) => guide.gender),
  ['男', '女']
)
v7Library.identities.pop()
assert.deepEqual(migrateSceneData(v7Library), v7Library)

const scholar = {
  id: 'shu-heng',
  name: '书衡',
  role: '带观众辨认碑帖上的字，讲讲古人怎样读书、写信与刻石。',
  avatar: 'full.webp',
  threeView: 'three.webp',
  faceCloseup: 'face.webp'
}
const v8Library = {
  guideCatalogVersion: 8,
  sampleGuidesAdded: true,
  identities: [scholar, { ...oldAyang, name: '临时名称' }],
  guideReleases: [{ guideId: scholar.id, snapshot: { ...scholar } }]
}
const renamedPoetLibrary = migrateSceneData(v8Library)
const [poet, ayang] = renamedPoetLibrary.identities
assert.equal(ayang.name, '临时名称')
assert.match(poet.role, /王维/)
assert.deepEqual(poet, { ...scholar, name: '王维', role: poet.role })
assert.deepEqual(renamedPoetLibrary.guideReleases[0].snapshot, scholar)
assert.deepEqual(migrateSceneData(renamedPoetLibrary), renamedPoetLibrary)
ayang.name = '锦央'
ayang.role = '## 角色设定\n\n- **身份**：博物馆讲解员'
assert.deepEqual(
  migrateSceneData(JSON.parse(JSON.stringify(renamedPoetLibrary))),
  renamedPoetLibrary
)
const withEditedScholar = (edits) =>
  migrateSceneData({ ...v8Library, identities: [{ ...scholar, ...edits }] }).identities[0]
assert.equal(withEditedScholar({ role: '我的山水讲解' }).role, poet.role)
assert.equal(withEditedScholar({ name: '我的文士' }).name, '我的文士')
assert.deepEqual(migrateSceneData({ ...v8Library, identities: [] }).identities, [])

const { guideRoleFor } = load('guide-roles')
const guideDrafts = [
  { id: 'qing-he', name: '李清照', role: '旧服饰角色' },
  { id: 'custom-mulan', name: '花木兰', role: '旧角色' },
  { id: 'custom-potter', name: '陶师傅', role: '专长是讲解青瓷的釉色。' },
  { ...oldAyang, name: '小博', role: '这是手工编辑过的旧草稿。' },
  { id: 'du-fu', name: '草堂先生', role: '旧角色' }
]
const originalGuideRelease = {
  guideId: 'custom-potter',
  snapshot: { ...guideDrafts[2] }
}
const guideConfigurations = {
  'custom-potter': { scenes: [{ knowledgeIds: [17], digitalIds: ['custom-potter'] }] }
}
const headings = ['身份与气质', '性格与待人', '语气与节奏', '答问方式', '语气示例']
function assertPersonaFormat(role) {
  assert.deepEqual(
    [...role.matchAll(/^### (.+)$/gm)].map((match) => match[1]),
    headings
  )
}
const allRoles = [...freshLibrary.identities.map((guide) => guide.role), guideRoleFor('花木兰')]
assert.equal(new Set(allRoles).size, allRoles.length)
allRoles.forEach(assertPersonaFormat)
for (const guideCatalogVersion of [9, 10, 11]) {
  const upgraded = migrateSceneData({
    guideCatalogVersion,
    modelCatalogVersion: 1,
    sampleGuidesAdded: true,
    identities: guideDrafts,
    guideConfigurations,
    guideReleases: [originalGuideRelease]
  })
  assert.equal(upgraded.guideCatalogVersion, 12)
  assert.deepEqual(
    upgraded.identities.map(({ id, name }) => [id, name]),
    guideDrafts.map(({ id, name }) => [id, name])
  )
  const roles = upgraded.identities.map((guide) => guide.role)
  roles.forEach(assertPersonaFormat)
  assert.equal(roles[0], freshLibrary.identities.find((guide) => guide.name === '李清照').role)
  assert.match(roles[1], /木兰诗/)
  assert.match(roles[2], /陶师傅/)
  assert.doesNotMatch(roles[2], /青瓷|釉色/)
  assert.equal(roles[3], guideRoleFor('小博', '阿央'))
  assert.notEqual(roles[3], guideRoleFor('小博'))
  assert.match(roles[4], /草堂先生/)
  assert.match(roles[4], /杜甫/)
  assert.deepEqual(upgraded.guideConfigurations['custom-potter'].scenes[0].knowledgeIds, [17])
  assert.equal(upgraded.guideReleases[0].snapshot.role, '专长是讲解青瓷的釉色。')
  upgraded.identities[0].role = '升级后自行调整的角色'
  assert.deepEqual(migrateSceneData(JSON.parse(JSON.stringify(upgraded))), upgraded)
}

const yueVoice = { voiceId: 'voice-yue', voiceName: '淡雅学姐', age: '青年', gender: '女' }
const bindings = { 'Chinese,Yue': yueVoice, English: { voiceId: 'voice-en', voiceName: 'Guide' } }
const legacySpeech = { language: 'Chinese', voiceId: 'old-voice', voiceName: '' }
assert.deepEqual(guideVoiceBindings(legacySpeech), {
  Chinese: { voiceId: 'old-voice', voiceName: '已配置音色' }
})
assert.equal(guideVoiceBindings({ ...legacySpeech, voicesByLanguage: bindings }), bindings)
assert.deepEqual(guideVoiceBindings({ ...legacySpeech, voicesByLanguage: {} }), {})
assert.deepEqual(guideVoiceBindings(undefined), {})
console.log(
  'Detailed guide roles, one-time draft migration and language-specific voice bindings passed'
)

function checkScopedScriptPublication() {
  const cache = {}
  const local = storageFor(new Map())
  const { aiState } = load('ai-store', cache, local)
  const { sceneState, guideConfiguration, guideConfigurationIssues, publishGuide } = load(
    'scene-store',
    cache,
    local
  )
  const [first, other] = sceneState.identities
  const global = aiState.script.find((rule) => rule.event === 'welcome' && rule.scope === 'global')
  const specific = {
    ...global,
    id: 700,
    scope: 'digital',
    digitalId: first.id,
    content: '本数字人专属的问候'
  }
  aiState.script.push(specific)
  aiState.script = aiState.script.filter((rule) => rule.event !== 'recordingTooShort')
  const welcomeIds = (guideId) =>
    publishGuide(guideId, 'all', [], '话术优先级')
      .dependencies.rules.filter((rule) => rule.event === 'welcome')
      .map((rule) => rule.id)
  assert.deepEqual(welcomeIds(first.id), [specific.id])
  assert.deepEqual(welcomeIds(other.id), [global.id])
  for (const scene of guideConfiguration(first.id).scenes) scene.scripts.welcome = global.id
  assert.deepEqual(welcomeIds(first.id), [global.id])
  guideConfiguration(other.id).scenes[0].scripts.welcome = specific.id
  assert.ok(guideConfigurationIssues(other.id).some((issue) => issue.includes('话术')))
}
checkScopedScriptPublication()

async function checkDefaultGuide() {
  const { nextTick } = require('vue')
  const [ayangId, otherId, museumId] = freshLibrary.identities.map((guide) => guide.id)
  const copy = (value) => JSON.parse(JSON.stringify(value))
  const legacy = copy(freshLibrary)
  delete legacy.defaultGuideId
  legacy.scenes[0].defaultDigitalId = otherId
  legacy.scenes[0].digitalIds = [ayangId, otherId]
  assert.equal(migrateSceneData(legacy).defaultGuideId, otherId)
  assert.equal(migrateSceneData({ ...legacy, defaultGuideId: 'missing' }).defaultGuideId, otherId)
  legacy.identities.find((guide) => guide.id === otherId).enabled = false
  const recovered = migrateSceneData(legacy)
  assert.equal(recovered.defaultGuideId, ayangId)
  assert.equal(recovered.scenes[0].defaultDigitalId, ayangId)
  assert.deepEqual(recovered.scenes[0].digitalIds, [ayangId])

  Object.assign(sceneState, copy(freshLibrary))
  const museum = sceneState.scenes.find((scene) => scene.id === 'museum')
  museum.digitalIds = [museumId]
  museum.defaultDigitalId = museumId
  const home = sceneState.scenes.find((scene) => scene.id === 'home')
  home.digitalIds.push(museumId)
  const perGuide = JSON.stringify(guideConfiguration(ayangId))
  publishGuide(ayangId, 'all', [], '设置前的版本')
  publishGuide(museumId, 'all', [], '博物馆默认角色')
  const release = releaseScenes('设置前的首页')
  const originalRelease = JSON.stringify(release)
  await nextTick()

  assert.throws(() => setDefaultGuide('missing'), /启用/)
  const write = localStorage.setItem
  localStorage.setItem = () => {
    throw new Error('QuotaExceededError')
  }
  try {
    assert.throws(() => setDefaultGuide(otherId), /保存失败/)
    assert.equal(sceneState.defaultGuideId, ayangId)
    assert.equal(home.defaultDigitalId, ayangId)
  } finally {
    localStorage.setItem = write
  }
  setDefaultGuide(otherId)
  assert.equal(sceneState.defaultGuideId, otherId)
  assert.deepEqual(sceneState.scenes[0].digitalIds, [ayangId, museumId, otherId])
  assert.equal(sceneState.scenes[0].defaultDigitalId, otherId)
  assert.equal(museum.defaultDigitalId, museumId)
  assert.deepEqual(sceneState.scenes.find((scene) => scene.id === 'knowledge').digitalIds, [
    otherId
  ])
  assert.equal(JSON.stringify(guideConfiguration(ayangId)), perGuide)
  assert.equal(JSON.stringify(release), originalRelease)
  const saved = JSON.parse(localStorage.getItem('museum-ai-scenes-v1'))
  assert.equal(migrateSceneData(saved).defaultGuideId, otherId)

  sceneState.identities.reverse()
  await nextTick()
  assert.equal(sceneState.defaultGuideId, otherId)
  sceneState.identities = sceneState.identities.filter((guide) => guide.id !== otherId)
  await nextTick()
  assert.equal(sceneState.defaultGuideId, ayangId)
  assert.deepEqual(sceneState.scenes[0].digitalIds, [ayangId, museumId])
  sceneState.identities = []
  await nextTick()
  assert.equal(sceneState.defaultGuideId, '')
  assert.ok(sceneState.scenes.every((scene) => scene.digitalIds.length === 0))
  sceneState.identities.push({ ...freshLibrary.identities[1] })
  await nextTick()
  assert.equal(sceneState.defaultGuideId, otherId)
  assert.equal(JSON.parse(localStorage.getItem('museum-ai-scenes-v1')).defaultGuideId, otherId)
  sceneState.identities.push({ ...freshLibrary.identities[2] })
  sceneState.identities[0].enabled = false
  await nextTick()
  assert.equal(sceneState.defaultGuideId, museumId)
  assert.throws(() => setDefaultGuide(otherId), /启用/)
  console.log(
    'Default guide selection, saved settings, migration, deletion and isolated releases passed'
  )
}

async function checkRetiredKnowledgeReferences() {
  const config = {
    scenes: [{ ...sceneState.scenes[0], knowledgeIds: [1, 2, 80, 81, 93] }],
    narrations: [
      { id: '旧讲解', knowledgeId: 80, text: '保留正文' },
      { id: '校本讲解', knowledgeId: 93 }
    ]
  }
  const release = {
    version: 1,
    config: { knowledgeIds: [1, 80, 81] },
    resolved: { knowledge: [{ id: 80, name: '非遗_织绣技艺讲解' }] }
  }
  const previousGuideRelease = { id: 'test:v1', configuration: config }
  const previousSceneRelease = { version: 3, snapshot: config }
  const userLibrary = { id: 93, name: '我的英语课', theme: '英语' }
  const stores = new Map([
    [
      'museum-ai-admin-design-v1',
      JSON.stringify({
        knowledgePackVersion: 5,
        knowledge: [
          { id: 1, name: '古代中国知识库', theme: '古代中国' },
          { id: 2, name: '青铜文明知识库', theme: '文物资料' },
          { id: 80, name: '非遗_织绣技艺讲解', starterPack: 'embroidery' },
          { id: 81, name: '英语陪练', starterPack: 'primary-english' },
          userLibrary
        ],
        digital: [
          {
            id: 1,
            name: '数字人',
            knowledge: '古代中国知识库',
            knowledgeIds: [1, 80, 81],
            releases: [release]
          },
          { id: 2, name: '学校助教', knowledge: userLibrary.name, knowledgeIds: [81, 93] }
        ]
      })
    ],
    [
      'museum-ai-scenes-v1',
      JSON.stringify({
        ...config,
        guideCatalogVersion: 12,
        guideConfigurations: { test: config },
        releases: [previousSceneRelease],
        guideReleases: [previousGuideRelease]
      })
    ]
  ])
  const isolated = {},
    storage = storageFor(stores)
  const { aiState: migrated, clearRetiredKnowledgeReferences } = load('ai-store', isolated, storage)
  const { sceneState: drafts, guideConfiguration } = load('scene-store', isolated, storage)
  assert.deepEqual(
    migrated.digital.map((d) => d.knowledgeIds),
    [[], [93]]
  )
  assert.deepEqual(
    migrated.digital.map((d) => d.knowledge),
    ['', userLibrary.name]
  )
  assert.deepEqual(migrated.digital[0].releases, [release])
  const restoredDraft = JSON.parse(JSON.stringify(release.config))
  clearRetiredKnowledgeReferences(restoredDraft)
  assert.deepEqual(restoredDraft.knowledgeIds, [])
  assert.deepEqual(drafts.guideReleases, [previousGuideRelease])
  assert.deepEqual(drafts.releases, [previousSceneRelease])
  for (const active of [
    drafts,
    drafts.guideConfigurations.test,
    guideConfiguration('新增数字人')
  ]) {
    assert.deepEqual(active.scenes[0].knowledgeIds, [2, 93])
    assert.equal(active.narrations[0].knowledgeId, undefined)
    assert.equal(active.narrations[0].text, '保留正文')
    assert.equal(active.narrations[1].knowledgeId, 93)
  }
  await require('vue').nextTick()
  assert.deepEqual(
    JSON.parse(storage.getItem('museum-ai-scenes-v1')).scenes[0].knowledgeIds,
    [2, 93]
  )
  assert.deepEqual(
    JSON.parse(storage.getItem('museum-ai-admin-design-v1')).digital[0].knowledgeIds,
    []
  )
  console.log(
    'Retired references cleared from saved drafts, new guides and restore; releases preserved'
  )
}
Promise.all([checkDefaultGuide(), checkRetiredKnowledgeReferences()]).catch((error) => {
  console.error(error)
  process.exitCode = 1
})
