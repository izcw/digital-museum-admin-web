const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const ts = require('typescript')
const { nextTick } = require('vue')
const root = path.resolve(__dirname, '..')
function loadStore(values = new Map()) {
  const storage = {
    getItem: (key) => values.get(key) || null,
    setItem: (key, value) => values.set(key, value)
  }
  const source = fs.readFileSync(path.join(root, 'src/views/ai/shared/ai-store.ts'), 'utf8')
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
  }).outputText
  const mod = { exports: {} }
  new Function('require', 'module', 'exports', 'localStorage', code)(
    (id) => (id.startsWith('@/assets/') ? { default: id } : require(id)),
    mod,
    mod.exports,
    storage
  )
  return { ...mod.exports, values }
}
async function main() {
  const {
    aiState,
    clone,
    digitalConfig,
    digitalIssues,
    publishDigital,
    promptRelease,
    resolveScript,
    references,
    values
  } = loadStore()
  const key = 'museum-ai-admin-design-v1'
  const configured = { ...aiState.models[1], id: 7, maskedKey: 'test******mask' }
  const existing = loadStore(
    new Map([[key, JSON.stringify({ modelCatalogVersion: 5, models: [configured] })]])
  )
  assert.deepEqual(existing.aiState.models[0], configured)
  assert.equal(existing.aiState.models[1].model, 'qwen-audio-3.1-tts-flash')
  assert.equal(existing.aiState.models[1].id, 8)
  assert.equal(existing.aiState.models[1].isDefault, false)
  assert.equal(loadStore(existing.values).aiState.models.length, 2)
  existing.aiState.models.pop()
  await nextTick()
  assert.equal(loadStore(existing.values).aiState.models.length, 1)
  const plus = {
    ...configured,
    model: 'qwen-audio-3.1-tts-plus',
    name: '千问 3.1 Plus 语音合成',
    credentialToken: 'test-token'
  }
  const switched = loadStore(
    new Map([[key, JSON.stringify({ modelCatalogVersion: 7, models: [plus] })]])
  )
  const [flash] = loadStore(switched.values).aiState.models
  assert.equal(flash.model, 'qwen-audio-3.1-tts-flash')
  assert.equal(flash.name, '千问 3.1 Flash 语音合成')
  assert.equal(flash.id, plus.id)
  assert.equal(flash.credentialToken, plus.credentialToken)
  const oldUpdate = '2026-11-30T09:17:12.000Z'
  const fullCreation = '2026-11-01T01:02:03.000Z'
  const dates = loadStore(
    new Map([
      [
        key,
        JSON.stringify({
          modelCatalogVersion: 4,
          models: [
            { createdAt: '2026-11-30', updatedAt: oldUpdate },
            { updatedAt: oldUpdate },
            { createdAt: fullCreation, updatedAt: oldUpdate },
            { createdAt: '2026-11-30', updatedAt: '2026-11-30' }
          ]
        })
      ]
    ])
  )
  const backfilled = JSON.parse(dates.values.get(key)).models
  assert.deepEqual(
    backfilled.map((m) => m.createdAt),
    [oldUpdate, oldUpdate, fullCreation, '2026-11-30T00:00:00', '2026-12-01T00:00:00']
  )
  dates.aiState.models[0].updatedAt = '2026-12-01T01:00:00.000Z'
  await nextTick()
  assert.equal(loadStore(dates.values).aiState.models[0].createdAt, oldUpdate)
  const previous = {
    models: [{ id: 9, model: 'old-model' }],
    digital: [{ id: 1, modelId: 9, releases: [{ config: { modelId: 9 } }] }],
    knowledge: [{ id: 1, embedding: 'old-model', embeddingId: 9 }]
  }
  const migrated = loadStore(new Map([[key, JSON.stringify(previous)]]))
  const [chat, tts] = migrated.aiState.models
  assert.deepEqual(
    migrated.aiState.models.map((m) => m.model),
    ['qwen3.8-omni-flash-realtime', 'speech-2.8-turbo', 'qwen-audio-3.1-tts-flash']
  )
  assert.equal(migrated.aiState.digital[0].modelId, chat.id)
  assert.notEqual(chat.id, 9)
  assert.equal(migrated.aiState.digital[0].releases[0].config.modelId, 9)
  assert.equal(migrated.aiState.knowledge[0].embeddingId, undefined)
  assert.deepEqual(tts.inputCapabilities, ['文本'])
  assert.deepEqual(tts.outputCapabilities, ['音频'])
  chat.inputCapabilities.push('图像')
  tts.languages = ['中文 (粤语)']
  await nextTick()
  const reopened = loadStore(migrated.values)
  assert.deepEqual(reopened.aiState.models[0].inputCapabilities, ['文本', '音频', '图像'])
  assert.deepEqual(reopened.aiState.models[0].outputCapabilities, ['文本'])
  assert.deepEqual(reopened.aiState.models[1].languages, ['中文 (粤语)'])
  const oldModel = {
    id: 17,
    name: '展厅模型',
    capabilities: ['图像识别', '语音识别 ASR', '语音合成 TTS']
  }
  const oldRelease = { resolved: { model: oldModel } }
  const savedCatalog = new Map([
    [
      key,
      JSON.stringify({
        modelCatalogVersion: 1,
        models: [oldModel],
        digital: [{ id: 2, modelId: 17, releases: [oldRelease] }]
      })
    ]
  ])
  const upgraded = loadStore(savedCatalog).aiState
  assert.deepEqual(upgraded.models[0].inputCapabilities, ['文本', '图像', '音频'])
  assert.deepEqual(upgraded.models[0].outputCapabilities, ['文本', '音频'])
  assert.equal(upgraded.models[0].id, 17)
  assert.deepEqual(upgraded.digital[0].releases[0], oldRelease)
  upgraded.models[0].outputCapabilities = []
  await nextTick()
  assert.deepEqual(loadStore(savedCatalog).aiState.models[0].outputCapabilities, [])
  const audioMigration = loadStore(
    new Map([
      [
        key,
        JSON.stringify({
          modelCatalogVersion: 2,
          models: [{ id: 10, inputCapabilities: ['语音'], outputCapabilities: ['语音', '文本'] }]
        })
      ]
    ])
  )
  assert.deepEqual(audioMigration.aiState.models[0].inputCapabilities, ['音频'])
  assert.deepEqual(loadStore(audioMigration.values).aiState.models[0].outputCapabilities, [
    '音频',
    '文本'
  ])
  const languageMigration = loadStore(
    new Map([
      [
        key,
        JSON.stringify({
          modelCatalogVersion: 3,
          models: [
            { id: 11, languages: ['英语', '粤语', '普通话', '中文 (粤语)'] },
            { id: 12, languages: [] }
          ]
        })
      ]
    ])
  )
  const languages = ['中文（普通话）', '中文 (粤语)', '英语']
  assert.deepEqual(aiState.models[0].languages, languages)
  assert.deepEqual(loadStore(languageMigration.values).aiState.models[0].languages, languages)
  assert.deepEqual(languageMigration.aiState.models[1].languages, [])
  const row = aiState.digital[0]
  assert.deepEqual(digitalIssues(row), [], 'seed digital should be publishable')
  const first = publishDigital(row, '首次发布')
  assert.equal(first.version, 1)
  assert.equal(row.publishedVersion, 1)
  const frozen = JSON.stringify(first)
  const prompt = aiState.prompt.find((p) => p.id === row.promptId)
  prompt.content = '新草稿内容'
  aiState.models[0].name = '更新模型名称'
  aiState.script.find((s) => s.event === 'timeout').content = '更新超时话术'
  row.name = '数字人新草稿'
  assert.equal(JSON.stringify(first), frozen, 'draft/dependency updates cannot mutate a release')
  assert.notEqual(JSON.stringify(digitalConfig(row)), JSON.stringify(first.config))
  assert.notEqual(
    promptRelease(row.promptId, 1).config.content,
    prompt.content,
    'pin published prompt version'
  )
  const second = publishDigital(row, '第二次发布')
  assert.equal(second.version, 2)
  assert.equal(first.config.name, '央央')
  Object.assign(row, clone(first.config))
  assert.equal(row.publishedVersion, 2, 'restore config does not publish')
  assert.equal(publishDigital(row, '恢复后发布').version, 3, 'versions monotonically increase')
  const global = resolveScript(row, 'timeout')
  const specific = {
    ...clone(global),
    id: 100,
    scope: 'digital',
    digitalId: row.id,
    content: '专属超时'
  }
  aiState.script.push(specific)
  assert.equal(resolveScript(row, 'timeout').id, 100, 'digital scope precedes global')
  row.scripts.timeout = global.id
  assert.equal(resolveScript(row, 'timeout').id, global.id, 'explicit choice precedes automatic')
  global.status = 'disabled'
  assert.ok(
    digitalIssues(row).some((v) => v.includes('请求超时')),
    'invalid explicit reference blocks publish'
  )
  delete row.scripts.timeout
  assert.equal(resolveScript(row, 'timeout').id, 100)
  row.modelId = aiState.models.find((m) => m.purpose === 'tts').id
  assert.ok(
    digitalIssues(row).some((v) => v.includes('对话模型')),
    'speech synthesis model cannot be used for conversation'
  )
  row.modelId = aiState.models[0].id
  const originalStatus = aiState.models[0].status
  aiState.models[0].status = 'disabled'
  assert.throws(() => publishDigital(row, '失败'), /对话模型/)
  aiState.models[0].status = originalStatus
  assert.ok(references('knowledge', 1).length)
  assert.ok(references('model', aiState.models[0].id).length)
  assert.ok(references('prompt', 1).length)
  assert.ok(references('script', global.id).length, 'active release protects inherited scripts')
  const original = aiState.resourcesByBase['1'].find((r) => r.directory === 'bronze')
  const isolated = aiState.resourcesByBase['2'].find((r) => r.id === original.id)
  const originalName = original.name
  isolated.name = '其他库单独修改'
  assert.equal(original.name, originalName)
  aiState.models[0].apiKey = 'sensitive-test-value'
  await nextTick()
  const stored = [...values.values()].at(-1)
  assert.ok(stored)
  assert.ok(
    !stored.includes('sensitive-test-value'),
    'credentials omitted from persisted preview state'
  )
  assert.equal(JSON.parse(stored).digital[0].releases[0].version, 3)
  console.log(
    'PASS: publication validation, immutable snapshots, fixed prompt versions, restore-as-draft, fallback precedence, reference protection, knowledge isolation, persistence without credentials'
  )
}
main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
