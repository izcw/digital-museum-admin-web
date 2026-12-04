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
  function load(file) {
    const source = fs.readFileSync(file, 'utf8')
    const code = ts.transpileModule(source, {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
    }).outputText
    const mod = { exports: {} }
    new Function('require', 'module', 'exports', 'localStorage', code)(
      (id) =>
        id.startsWith('@/assets/')
          ? { default: id }
          : id.startsWith('.')
            ? id.endsWith('.json')
              ? require(path.resolve(path.dirname(file), id))
              : load(path.resolve(path.dirname(file), id + '.ts'))
            : require(id),
      mod,
      mod.exports,
      storage
    )
    return mod.exports
  }
  return { ...load(path.join(root, 'src/views/ai/shared/ai-store.ts')), values }
}
async function testFileTagMigration(fresh, key) {
  const names = (file) => (file.tags || '').split(',').filter(Boolean)
  const expected = new Map()
  const used = new Set()
  for (const file of Object.values(fresh.resourcesByBase).flat()) {
    const labels = names(file)
    assert.ok(labels.length >= 2 && labels.length <= 3, file.name)
    assert.equal(new Set(labels).size, labels.length, file.name)
    if (expected.has(file.preview)) assert.deepEqual(labels, expected.get(file.preview))
    expected.set(file.preview, labels)
    labels.forEach((label) => used.add(label))
  }
  assert.equal(expected.size, 20)
  assert.deepEqual(new Set(fresh.tags.map((tag) => tag.name)), used)
  assert.equal(new Set(fresh.tags.map((tag) => tag.group)).size, 3)
  assert.ok(fresh.tags.every((tag) => tag.group && tag.remark.trim()))

  const history = fresh.knowledge.find((base) => base.starterPack === 'china-history')
  const files = JSON.parse(JSON.stringify(fresh.resourcesByBase[history.id]))
  const [original, mixed, empty, customOnly, replaced, rewritten, customizedTheme] = files
  for (const file of files) file.tags = '从古至今'
  mixed.tags = '古代中国,校本研读'
  empty.tags = ''
  customOnly.tags = '校本研读'
  Object.assign(replaced, { localFile: true, assetKey: 'replacement-file' })
  rewritten.content = '教师新讲稿'
  customizedTheme.tags = '文物'
  const founding = fresh.knowledge.find((base) => base.starterPack === 'history-founding')
  const manuallyTagged = { ...fresh.resourcesByBase[founding.id][0], tags: '文物资料' }
  const upload = {
    ...original,
    id: 60,
    name: '校内导览.docx',
    preview: '',
    localFile: true,
    assetKey: 'uploaded-file',
    tags: '学生适读'
  }
  files.push(upload)
  const release = {
    version: 1,
    config: { knowledgeIds: [history.id] },
    resolved: { knowledge: [{ id: history.id, files: [{ ...original }] }] }
  }
  const userTag = { id: 82, name: '校本研读', color: '#774422', remark: '教研组使用' }
  const cache = new Map([
    [
      key,
      JSON.stringify({
        knowledgePackVersion: 7,
        knowledge: [history, founding],
        resourcesByBase: { [history.id]: files, [founding.id]: [manuallyTagged] },
        tags: [
          userTag,
          { id: 83, name: '文物', color: '#774422', remark: '馆内选用' },
          { id: 2, name: '学生适读', color: '#9333ea', remark: '适读内容分类' },
          { id: 3, name: '从古至今', color: '#409eff', remark: '' }
        ],
        digital: [{ ...fresh.digital[0], releases: [release] }]
      })
    ]
  ])
  const migrated = loadStore(cache).aiState
  assert.equal(migrated.knowledgePackVersion, 8)
  assert.equal(JSON.parse(cache.get(key)).knowledgePackVersion, 8)
  const rows = migrated.resourcesByBase[history.id]
  const byId = (file) => rows.find((row) => row.id === file.id)
  assert.deepEqual(new Set(names(byId(original))), new Set(expected.get(original.preview)))
  assert.deepEqual(
    new Set(names(byId(mixed))),
    new Set([...expected.get(mixed.preview), userTag.name])
  )
  for (const unchanged of [empty, customOnly, replaced, rewritten, upload]) {
    assert.deepEqual(byId(unchanged), unchanged)
  }
  assert.deepEqual(
    new Set(names(byId(customizedTheme))),
    new Set([...expected.get(customizedTheme.preview), '文物'])
  )
  assert.deepEqual(migrated.resourcesByBase[founding.id][0], manuallyTagged)
  for (const [key, value] of Object.entries(userTag)) {
    assert.equal(migrated.tags.find((tag) => tag.name === userTag.name)?.[key], value)
  }
  for (const name of ['从古至今', '学生适读']) {
    assert.ok(migrated.tags.some((tag) => tag.name === name))
  }
  assert.deepEqual(migrated.digital[0].releases[0], release)

  const oldName = names(byId(original))[0]
  const newName = '本馆自定义名称'
  migrated.tags.find((tag) => tag.name === oldName).name = newName
  for (const row of rows)
    row.tags = names(row)
      .map((name) => (name === oldName ? newName : name))
      .join(',')
  byId(mixed).tags = ''
  rows.splice(rows.indexOf(byId(customOnly)), 1)
  await nextTick()
  const reopened = loadStore(cache).aiState
  assert.deepEqual(reopened.resourcesByBase[history.id], rows)
  assert.ok(!reopened.tags.some((tag) => tag.name === oldName))
  assert.ok(reopened.tags.some((tag) => tag.name === newName))
}
async function testDialoguePresetMigration(key) {
  const stamp = '2026-09-11 10:30:00'
  const content =
    '你是面向{{ageGroup}}的博物馆讲解员。仅根据{{context}}回答{{question}}，资料不足时说明无法确认。'
  const variableDefs = ['ageGroup', 'context', 'question'].map((name) => ({
    name,
    required: true,
    description: '',
    defaultValue: '',
    testValue: ''
  }))
  const published = {
    version: 1,
    at: stamp,
    note: '初始示例版本',
    config: { content, variableDefs, scene: '知识问答' },
    resolved: {}
  }
  const oldRule = {
    id: 1,
    name: '学生问答系统提示词',
    scene: '知识问答',
    version: 'V1',
    variables: 'question, context, ageGroup',
    variableDefs,
    content,
    status: 'enabled',
    updatedAt: stamp,
    remark: '生产使用版本',
    releases: [published],
    publishedVersion: 1
  }
  const customRule = {
    ...oldRule,
    id: 2,
    name: '校园讲解',
    content: '保留我的草稿',
    status: 'disabled'
  }
  const welcome = {
    id: 1,
    name: '通用欢迎语',
    category: '欢迎语',
    digitalHuman: '全部数字人',
    content: '你好，我是你的数字讲解员。今天想了解哪一件文物呢？',
    trigger: '进入数字人页面后首次播放',
    status: 'enabled',
    updatedAt: stamp,
    remark: '',
    event: 'welcome',
    scope: 'global',
    spokenContent: '',
    action: 'none'
  }
  const disabled = {
    ...welcome,
    id: 2,
    name: '无知识兜底',
    category: '无知识兜底',
    event: 'noAnswer',
    content: '这个问题我暂时没有找到可靠资料。你可以换个问法，或者选择一个推荐问题。',
    trigger: '检索结果低于可信阈值时',
    status: 'disabled',
    updatedAt: '2026-09-10 13:40:00',
    action: 'retry',
    remark: '禁止自行补充事实'
  }
  const customScript = {
    ...welcome,
    id: 7,
    scope: 'digital',
    digitalId: 'zhi-jin',
    name: '校本欢迎语'
  }
  const cache = new Map([
    [
      key,
      JSON.stringify({ prompt: [oldRule, customRule], script: [welcome, disabled, customScript] })
    ]
  ])
  const { aiState, promptRelease } = loadStore(cache)
  assert.equal(aiState.dialoguePresetVersion, 1)
  assert.equal(aiState.prompt[0].name, '首页综合问答')
  assert.notEqual(aiState.prompt[0].content, content)
  assert.deepEqual(aiState.prompt[0].releases, [published])
  assert.deepEqual(promptRelease(1, 1), published)
  assert.deepEqual(
    aiState.prompt.find((row) => row.id === 2),
    customRule
  )
  assert.equal(
    aiState.prompt.some((row) => row.id === 3),
    false
  )
  assert.notEqual(aiState.script.find((row) => row.id === 1).content, welcome.content)
  assert.equal(aiState.script.find((row) => row.id === 2).status, 'disabled')
  assert.equal(
    aiState.script.some((row) => row.id === 3),
    false
  )
  assert.deepEqual(
    aiState.script.find((row) => row.id === 7),
    customScript
  )
  const recording = aiState.script.find((row) => row.event === 'recordingTooShort')
  assert.ok(recording?.content)
  assert.equal(new Set(aiState.script.map((row) => row.id)).size, aiState.script.length)
  aiState.prompt[0].name = '自定义规则'
  aiState.script = aiState.script.filter((row) => row.id !== recording.id)
  await nextTick()
  const reopened = loadStore(cache).aiState
  assert.deepEqual(reopened.prompt, aiState.prompt)
  assert.deepEqual(reopened.script, aiState.script)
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
  await testFileTagMigration(aiState, key)
  await testDialoguePresetMigration(key)
  const packs = aiState.knowledge.filter((base) => base.starterPack)
  const originalPacks = packs.filter((base) => base.starterPack === 'china-history')
  assert.deepEqual(
    originalPacks.map((base) => aiState.resourcesByBase[base.id].length),
    [9]
  )
  assert.ok(
    !aiState.knowledge.some(
      (base) => base.id === 1 || ['embroidery', 'primary-english'].includes(base.starterPack)
    )
  )
  assert.equal(aiState.resourcesByBase['1'], undefined)
  assert.deepEqual(
    aiState.resourcesByBase['2'].map((file) => file.name),
    ['青铜器知识手册.docx']
  )
  for (const base of packs) {
    const files = aiState.resourcesByBase[base.id]
    assert.ok(files.length)
    if (originalPacks.includes(base))
      assert.equal(files.filter((file) => file.directory === 'faq').length, 1)
    for (const file of files) {
      assert.equal(file.chunks, file.segments.length)
      const bytes = fs.statSync(path.join(root, 'public', file.preview)).size
      assert.equal(file.size, Math.ceil(bytes / 1024) + ' KB')
      if (file.type === 'markdown') {
        assert.equal(
          fs
            .readFileSync(path.join(root, 'public', file.preview), 'utf8')
            .replaceAll('\r\n', '\n')
            .trimEnd(),
          file.content
        )
      }
    }
  }
  const bronze = aiState.resourcesByBase['2'].find((file) => file.name === '青铜器知识手册.docx')
  assert.ok(fs.existsSync(path.join(root, 'public', bronze.preview)))
  const editedBronze = { ...bronze, content: '我写的说明', preview: '' }
  const versionTwo = new Map([
    [
      key,
      JSON.stringify({
        knowledgePackVersion: 2,
        knowledge: [
          { id: 15, name: '本校自编时间线', theme: '文物' },
          { id: 16, starterPack: 'embroidery', name: '校本织绣', theme: '非遗织绣' },
          { id: 17, starterPack: 'primary-english', name: '我的英语', theme: '小学英语' }
        ],
        resourcesByBase: { 15: [] }
      })
    ]
  ])
  const upgradedHistory = loadStore(versionTwo)
  const history = upgradedHistory.aiState.knowledge.find(
    (base) => base.starterPack === 'china-history'
  )
  assert.equal(history.name, '中华上下五千年知识库')
  assert.equal(history.theme, '从古至今')
  assert.ok(!history.artifactCategory)
  assert.equal(history.industry, undefined)
  assert.equal(upgradedHistory.aiState.knowledge.length, 12)
  assert.deepEqual(
    upgradedHistory.aiState.knowledge
      .filter((base) => base.id <= 17)
      .map((base) => [base.name, base.theme]),
    [['本校自编时间线', '文物']]
  )
  const historyFiles = upgradedHistory.aiState.resourcesByBase[history.id]
  assert.equal(historyFiles.filter((file) => file.name.endsWith('.docx')).length, 8)
  assert.ok(
    historyFiles
      .find((file) => file.directory === 'faq')
      .spreadsheetData.every(
        (row) => row['问题'] && row['相似问'] && row['答案'] && row['关联资料']
      )
  )
  history.name = '校内历史资料'
  await nextTick()
  assert.equal(
    loadStore(versionTwo).aiState.knowledge.find((base) => base.id === history.id).name,
    history.name
  )
  upgradedHistory.aiState.knowledge = upgradedHistory.aiState.knowledge.filter(
    (base) => base.id !== history.id
  )
  await nextTick()
  assert.equal(loadStore(versionTwo).aiState.knowledge.length, 11)
  const customPackCategory = loadStore(
    new Map([
      [
        key,
        JSON.stringify({
          knowledgePackVersion: 2,
          knowledge: [{ id: 16, name: '馆藏织绣', theme: '学校专题' }]
        })
      ]
    ])
  ).aiState.knowledge
  assert.equal(customPackCategory.find((base) => base.id === 16).theme, '学校专题')
  assert.equal(
    customPackCategory.some((base) => base.starterPack === 'primary-english'),
    false
  )
  const versionThree = new Map([
    [
      key,
      JSON.stringify({
        knowledgePackVersion: 3,
        knowledge: [
          { id: 42, starterPack: 'china-history', name: '我的通史', theme: '文物' },
          { id: 43, starterPack: 'embroidery', name: '绣片资料', theme: '校本课程' }
        ],
        knowledgeCategories: ['校本课程']
      })
    ]
  ])
  const upgradedTopics = loadStore(versionThree).aiState
  assert.equal(upgradedTopics.knowledge.find((base) => base.id === 42).theme, '从古至今')
  assert.equal(
    upgradedTopics.knowledge.find((base) => base.id === 43),
    undefined
  )
  assert.deepEqual(upgradedTopics.knowledgeCategories, ['校本课程'])
  assert.equal(
    upgradedTopics.knowledge.some((base) => base.starterPack === 'primary-english'),
    false
  )
  const painting = upgradedTopics.knowledge.find((base) => base.artifactEra === '新中国')
  assert.equal(painting.artifactCategory, '书画类')
  upgradedTopics.knowledge = upgradedTopics.knowledge.filter((base) => base.id !== painting.id)
  await nextTick()
  assert.equal(
    loadStore(versionThree).aiState.knowledge.some((base) => base.id === painting.id),
    false
  )
  const custom = { id: 4, name: '自建资料', theme: '个人分类' }
  const legacy = new Map([
    [
      key,
      JSON.stringify({
        knowledge: [custom, { id: 2, name: '青铜文明知识库', theme: '校本课程' }],
        resourcesByBase: { 2: [editedBronze], 4: [] }
      })
    ]
  ])
  const {
    aiState: upgradedKnowledge,
    createKnowledgeCategory,
    artifactCategories,
    artifactEras,
    historyEras,
    matchesHistoryEra,
    knowledgeSubjects,
    defaultKnowledgeCategories,
    knowledgeCategoryName
  } = loadStore(legacy)
  assert.equal(upgradedKnowledge.knowledge.find((base) => base.id === 4).name, custom.name)
  assert.equal(upgradedKnowledge.knowledge.find((base) => base.id === 2).theme, '校本课程')
  assert.equal(upgradedKnowledge.resourcesByBase['2'][0].content, editedBronze.content)
  assert.deepEqual(upgradedKnowledge.knowledgeCategories, [])
  assert.deepEqual(defaultKnowledgeCategories, ['科目', '文物资料', '从古至今', '其他'])
  assert.deepEqual(knowledgeSubjects, [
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
  ])
  assert.deepEqual(aiState.subjectCategoryOrder, knowledgeSubjects)
  assert.deepEqual(aiState.historyEraOrder, historyEras)
  assert.equal(historyEras.at(0), '旧石器时代')
  assert.equal(historyEras.at(-1), '中华人民共和国')
  assert.equal(new Set(historyEras).size, historyEras.length)
  assert.ok(historyEras.includes('三皇五帝（传说时代）'))
  for (const [actual, parent] of [
    ['春秋', '东周'],
    ['东汉', '汉'],
    ['东晋', '晋'],
    ['南宋', '宋']
  ]) {
    assert.equal(matchesHistoryEra(actual, parent), true)
    assert.equal(matchesHistoryEra(parent, actual), false)
  }
  assert.equal(matchesHistoryEra('新', '汉'), false)
  assert.equal(matchesHistoryEra(undefined, '宋'), false)
  assert.ok(packs.some((base) => base.historyEra === '旧石器时代'))
  assert.ok(packs.some((base) => base.historyEra === '中华人民共和国'))
  assert.equal(aiState.knowledge.find((base) => base.id === 2).artifactCategory, '金属类')
  const manifest = require('../src/views/ai/knowledge/data/starter-packs.json')
  const stamp = '2026-12-03T00:00:00+08:00'
  const legacyTextiles = manifest.legacyTextileFiles.map((file, index) => ({
    id: index + 1,
    name: file.name,
    type: file.type,
    directory: file.directory,
    size: Math.ceil(file.bytes / 1024) + ' KB',
    status: 'enabled',
    parseStatus: '已完成',
    chunks: file.segments.length,
    segments: file.segments,
    content: file.segments.join('\n\n'),
    ...(file.rows ? { spreadsheetData: file.rows } : {}),
    preview: '/knowledge-packs/' + file.path,
    source: '央博博物馆原创资料',
    tags: '文物资料',
    createdAt: stamp,
    updatedAt: stamp,
    parsedAt: stamp
  }))
  const changed = { ...legacyTextiles[0], content: '教师补充的本校说明' }
  const uploaded = { ...legacyTextiles[1], id: 9, assetKey: 'upload-key', name: '课堂练习.docx' }
  const versionFour = new Map([
    [
      key,
      JSON.stringify({
        knowledgePackVersion: 4,
        knowledge: [
          { id: 1, name: '原厂库改过名称', theme: '学校', remark: '学生端默认知识来源' },
          { id: 6, starterPack: 'embroidery', name: '自定义绣课', theme: '综合' },
          { id: 7, starterPack: 'primary-english', name: 'k12教育_小学英语陪练', theme: '英语' },
          { id: 8, name: '古代中国知识库', theme: '古代中国' },
          { id: 12, name: '非遗_织绣技艺讲解', theme: '校本课程' },
          { id: 13, name: 'k12教育_小学英语陪练', theme: '英语' },
          {
            id: 16,
            starterPack: 'artifact-textiles',
            name: '织物纹样与工艺知识库',
            theme: '文物资料',
            artifactCategory: '织物类'
          }
        ],
        resourcesByBase: {
          1: [{ id: 1 }],
          6: [{ id: 2 }],
          7: [],
          8: [{ id: 1 }],
          16: [changed, legacyTextiles[2], legacyTextiles[3], uploaded]
        },
        directoriesByBase: { 1: [], 6: [], 7: [], 8: [] },
        knowledgeCategoryOrder: ['文物资料', '英语', '校本课程', '数学', '语文', '古代中国', '综合']
      })
    ]
  ])
  const v4 = loadStore(versionFour).aiState
  assert.deepEqual(v4.retiredKnowledgeIds, [1, 6, 7])
  assert.ok(v4.retiredKnowledgeNames.includes('自定义绣课'))
  for (const id of v4.retiredKnowledgeIds) {
    assert.ok(!v4.knowledge.some((base) => base.id === id))
    assert.equal(v4.resourcesByBase[id], undefined)
    assert.equal(v4.directoriesByBase[id], undefined)
  }
  assert.equal(v4.knowledge.find((base) => base.id === 8).theme, '从古至今')
  assert.equal(v4.knowledge.find((base) => base.id === 12).name, '非遗_织绣技艺讲解')
  assert.equal(v4.knowledge.find((base) => base.id === 13).name, 'k12教育_小学英语陪练')
  assert.deepEqual(v4.knowledgeCategoryOrder, ['文物资料', '科目', '校本课程', '从古至今', '其他'])
  assert.deepEqual(v4.subjectCategoryOrder.slice(0, 3), ['英语', '数学', '语文'])
  assert.equal(v4.subjectCategoryOrder.length, knowledgeSubjects.length)
  const textileResources = v4.resourcesByBase[16]
  assert.deepEqual(
    textileResources.map((file) => file.id),
    [1, 3, 9]
  )
  assert.deepEqual(textileResources[0], changed)
  assert.ok(textileResources[1].content.includes('香色缂丝金龙夹龙袍'))
  assert.deepEqual(textileResources[2], uploaded)
  assert.ok(!v4.knowledge.some((base) => base.starterPack === 'china-history'))
  assert.deepEqual(loadStore(versionFour).aiState.resourcesByBase[16], textileResources)
  const v5 = loadStore(
    new Map([
      [
        key,
        JSON.stringify({
          knowledgePackVersion: 5,
          knowledge: [{ id: 1, name: '我自己的研究', theme: '学校' }],
          resourcesByBase: { 1: [] },
          knowledgeCategoryOrder: [
            '语文',
            '历史',
            '数学',
            '英语',
            '科学',
            '综合',
            '文物资料',
            '古代中国'
          ]
        })
      ]
    ])
  ).aiState
  assert.equal(v5.knowledge[0].name, '我自己的研究')
  assert.deepEqual(v5.subjectCategoryOrder, knowledgeSubjects)
  assert.deepEqual(v5.knowledgeCategoryOrder, defaultKnowledgeCategories)
  const v6 = loadStore(
    new Map([
      [
        key,
        JSON.stringify({
          knowledgePackVersion: 6,
          knowledge: [
            { id: 21, name: '语音小项目', theme: '信息技术' },
            { id: 22, name: '公民生活', theme: '道德与法治' },
            { id: 23, name: '法律案例', theme: '思想政治' },
            { id: 24, name: '多语戏剧', theme: '其他外语' },
            { id: 25, name: '本馆戏剧交流', theme: '戏剧交流' }
          ],
          resourcesByBase: { 21: [{ id: 99, name: '我上传的课件' }] },
          knowledgeCategories: ['信息技术', '其他外语', '思想政治', '戏剧交流'],
          knowledgeCategoryOrder: ['从古至今', '艺术', '戏剧交流', '科目', '文物资料'],
          historyEraOrder: ['中华民国', '宋'],
          subjectCategoryOrder: [
            '英语',
            '信息科技',
            '数学',
            '语文',
            '思想政治',
            '历史',
            '综合',
            '艺术',
            '其他外语'
          ]
        })
      ]
    ])
  ).aiState
  assert.deepEqual(
    v6.knowledge.map((base) => [base.id, base.theme]),
    [
      [21, '综合'],
      [22, '政治'],
      [23, '政治'],
      [24, '综合'],
      [25, '戏剧交流']
    ]
  )
  assert.equal(v6.resourcesByBase[21][0].name, '我上传的课件')
  assert.deepEqual(v6.knowledgeCategories, ['戏剧交流'])
  assert.deepEqual(v6.knowledgeCategoryOrder, ['从古至今', '科目', '戏剧交流', '文物资料', '其他'])
  assert.deepEqual(v6.subjectCategoryOrder.slice(0, 3), ['英语', '数学', '语文'])
  assert.deepEqual(new Set(v6.subjectCategoryOrder), new Set(knowledgeSubjects))
  assert.deepEqual(v6.historyEraOrder, historyEras)
  assert.deepEqual(aiState.knowledgeCategoryOrder, defaultKnowledgeCategories)
  assert.deepEqual(aiState.artifactCategoryOrder, artifactCategories)
  assert.deepEqual(
    new Set(packs.filter((base) => base.theme === '文物资料').map((base) => base.artifactCategory)),
    new Set(artifactCategories)
  )
  assert.equal(artifactEras.at(0), '旧石器时代')
  assert.equal(artifactEras.at(-1), '新中国')
  assert.equal(knowledgeCategoryName({ theme: '文物' }), '文物资料')
  const oldDraft = aiState.knowledge.find((base) => base.id === 3)
  assert.equal(oldDraft.artifactCategory, '陶瓷类')
  assert.equal(oldDraft.status, 'disabled')
  const sharedFile = packs.find((base) => base.starterPack === 'artifact-metal')
  const topicBronze = aiState.resourcesByBase[sharedFile.id][0]
  assert.equal(topicBronze.preview, bronze.preview)
  assert.notEqual(topicBronze.segments, bronze.segments)
  upgradedKnowledge.artifactCategoryOrder.reverse()
  upgradedKnowledge.knowledgeCategoryOrder.reverse()
  await nextTick()
  assert.deepEqual(
    loadStore(legacy).aiState.artifactCategoryOrder,
    [...artifactCategories].reverse()
  )
  assert.deepEqual(
    loadStore(legacy).aiState.knowledgeCategoryOrder,
    [...defaultKnowledgeCategories].reverse()
  )
  assert.equal(knowledgeCategoryName({ industry: ' 教育行业 ', theme: '小学英语' }), '小学英语')
  assert.equal(knowledgeCategoryName({ industry: ' ', theme: ' 校本课程 ' }), '校本课程')
  assert.equal(knowledgeCategoryName({ theme: '古代中国' }), '从古至今')
  for (const theme of ['瓷器艺术', '古代中国/青铜器', '瓷器艺术/青花瓷']) {
    assert.equal(knowledgeCategoryName({ industry: '历史行业', theme }), theme)
  }
  assert.equal(knowledgeCategoryName({ industry: '教育行业' }), '')
  assert.equal(knowledgeCategoryName({ industry: '教育行业', theme: '  ' }), '')
  assert.equal(knowledgeCategoryName({}), '')
  for (const name of [
    '  ',
    '全部',
    ' 全部分类 ',
    '未分组',
    ' 校本课程 ',
    ...defaultKnowledgeCategories,
    ...knowledgeSubjects
  ])
    assert.throws(() => createKnowledgeCategory(name), /目录名称|系统分类/)
  assert.equal(createKnowledgeCategory('  岭南文物  '), '岭南文物')
  assert.throws(() => createKnowledgeCategory('岭南文物'), /目录名称已存在/)
  assert.deepEqual(loadStore(legacy).aiState.knowledgeCategories, ['岭南文物'])
  const sampleId = upgradedKnowledge.knowledge.find((base) => base.starterPack).id
  assert.ok(sampleId > 4)
  upgradedKnowledge.knowledge = upgradedKnowledge.knowledge.filter((base) => base.id !== sampleId)
  await nextTick()
  assert.equal(
    loadStore(legacy).aiState.knowledge.some((base) => base.id === sampleId),
    false
  )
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
  assert.deepEqual(row.knowledgeIds, [], 'removal must not bind another library automatically')
  assert.ok(digitalIssues(row).some((issue) => issue.includes('知识库')))
  row.knowledgeIds = [2]
  assert.deepEqual(digitalIssues(row), [], 'configured digital should be publishable')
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
  assert.ok(references('knowledge', 2).length)
  assert.ok(references('model', aiState.models[0].id).length)
  assert.ok(references('prompt', 1).length)
  assert.ok(references('script', global.id).length, 'active release protects inherited scripts')
  const original = bronze
  const isolated = topicBronze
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
