const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const ts = require('typescript')
const values = new Map()
const localStorage = { getItem: (k) => values.get(k) || null, setItem: (k, v) => values.set(k, v) }
const cache = {}
function load(name) {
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
    (id) =>
      id === './ai-store'
        ? load('ai-store')
        : id.startsWith('@/assets/')
          ? { default: id }
          : require(id),
    mod,
    mod.exports,
    localStorage
  )
  return mod.exports
}
const { aiState, references } = load('ai-store')
const {
  sceneState,
  sceneIssues,
  releaseScenes,
  migrateSceneData,
  publishGuide,
  guideConfiguration,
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
const newGuides = [['mo-zhu', '墨竹'], ['qing-he', '青禾'], ...contemporaryGuides]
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
  ['zhi-jin', 'custom-guide', 'qing-he', 'xing-fan', 'zhi-wei', 'li-bai']
)
const upgradedLibrary = migrateSceneData({
  guideCatalogVersion: 2,
  sampleGuidesAdded: true,
  identities: [{ id: 'qing-he', name: '青禾老师' }],
  scenes: []
})
assert.deepEqual(
  upgradedLibrary.identities.map((guide) => guide.name),
  ['阿央', '青禾老师', '星帆', '知微', '李白']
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
  ['阿央', '青禾', '李白']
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
    ['李白', '/digital-human/li-bai.png']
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
assert.deepEqual(ayangLibrary.identities, [{ ...oldAyang, avatar: '/digital-human/a-yang.png' }])
assert.deepEqual(ayangLibrary.guideReleases[0].snapshot, oldAyang)
ayangLibrary.identities[0].avatar = 'custom-portrait.png'
assert.deepEqual(migrateSceneData(ayangLibrary), ayangLibrary)
