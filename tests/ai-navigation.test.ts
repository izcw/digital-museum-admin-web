import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createMemoryHistory, createRouter } from 'vue-router'
import {
  aiMenuEntries,
  conversationRecordRedirects,
  knowledgeMenuEntries,
  usageStatsRedirects
} from '../src/router/core/ai-navigation'
import type { AppRouteRecord } from '../src/types/router'

function entry(name: string, path: string): AppRouteRecord {
  return { name, path, meta: { title: name } }
}

const base = entry('AiKnowledgeBase', 'base')
const rules = entry('AiPromptTemplate', 'prompt')
const scripts = entry('AiDialogueScript', 'script')
const tag = entry('AiKnowledgeTag', 'tag')

function group(children: AppRouteRecord[]): AppRouteRecord {
  return { ...entry('AiKnowledge', 'knowledge'), children }
}

test('an empty directory or the old tag entry grants no knowledge or dialogue menu', () => {
  assert.deepEqual(knowledgeMenuEntries(entry('AiKnowledge', 'knowledge')), [])
  assert.deepEqual(knowledgeMenuEntries(group([tag])), [])
})

test('the knowledge grant alone opens only the library', () => {
  const [library, ...others] = knowledgeMenuEntries(group([base]))
  assert.deepEqual(others, [])
  assert.equal(library.name, 'AiKnowledgeBase')
  assert.equal(library.path, '/ai/knowledge')
})

test('a single dialogue grant opens only its authorized tab', () => {
  for (const [child, tab] of [
    [rules, 'rules'],
    [scripts, 'scripts']
  ] as const) {
    const [dialogue, ...others] = knowledgeMenuEntries(group([child]))
    assert.deepEqual(others, [])
    assert.equal(dialogue.name, 'AiDialogueConfig')
    assert.equal(dialogue.path, '/ai/dialogue-config')
    assert.deepEqual(dialogue.meta.dialogueTabs, [tab])
  }
})

test('combining grants yields two direct entries without changing the source permission tree', () => {
  const original = group([scripts, tag, rules, base])
  const before = structuredClone(original)
  const entries = knowledgeMenuEntries(original)
  assert.deepEqual(
    entries.map((item) => item.name),
    ['AiKnowledgeBase', 'AiDialogueConfig']
  )
  assert.deepEqual(entries[1].meta.dialogueTabs, ['rules', 'scripts'])
  assert.deepEqual(original, before)
})

const sessions = entry('AiConversationRecord', 'record')
const turns = entry('AiQaRecord', 'qa')
const review = entry('AiContentReview', 'review')
function conversation(children: AppRouteRecord[]): AppRouteRecord {
  return { ...entry('AiConversation', 'conversation'), children }
}

test('conversation records sit immediately after dialogue configuration regardless of backend order', () => {
  const tree = [
    conversation([turns, review, sessions]),
    entry('Other', 'other'),
    group([base, rules])
  ]
  const before = structuredClone(tree)
  const entries = aiMenuEntries(tree)
  assert.deepEqual(
    entries.map((item) => item.name),
    ['Other', 'AiKnowledgeBase', 'AiDialogueConfig', 'AiConversationRecords']
  )
  const records = entries[3]
  assert.equal(records.meta.title, '对话记录')
  assert.equal(records.path, '/ai/conversation')
  assert.equal(records.component, '/ai/conversation/records')
  assert.deepEqual(records.meta.conversationAccess, ['sessions', 'turns'])
  assert.deepEqual(tree, before)
})

test('each record grant opens only its permitted view and legacy bookmark', () => {
  for (const [child, access] of [
    [sessions, 'sessions'],
    [turns, 'turns']
  ] as const) {
    const [records, ...others] = aiMenuEntries([conversation([review, child])])
    assert.deepEqual(others, [])
    assert.equal(records.name, 'AiConversationRecords')
    assert.deepEqual(records.meta.conversationAccess, [access])
    assert.deepEqual(conversationRecordRedirects(records.meta.conversationAccess), [
      {
        path: `/ai/conversation/${child.path}`,
        name: child.name,
        redirect: { name: 'AiConversationRecords' }
      }
    ])
  }
})

test('review or directory permissions alone expose no record page or review queue', () => {
  assert.deepEqual(aiMenuEntries([conversation([review])]), [])
  assert.deepEqual(aiMenuEntries([conversation([])]), [])
  assert.deepEqual(conversationRecordRedirects(), [])
  const [custom] = aiMenuEntries([conversation([review, entry('CustomMenu', 'custom')])])
  assert.equal(custom.name, 'CustomMenu')
  assert.equal(custom.path, '/ai/conversation/custom')
})

test('legacy bookmarks retain the search and turn location after the route changes', async () => {
  const [records] = aiMenuEntries([conversation([sessions, turns, review])])
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { name: records.name, path: records.path, component: {} },
      ...conversationRecordRedirects(records.meta.conversationAccess)
    ]
  })
  const query = { q: '青铜爵', session: 'visit-1', turn: 'turn-3' }
  for (const name of ['AiQaRecord', 'AiConversationRecord']) {
    await router.push({ name, query, hash: '#turn-3' })
    assert.equal(router.currentRoute.value.name, 'AiConversationRecords')
    assert.deepEqual(router.currentRoute.value.query, query)
    assert.equal(router.currentRoute.value.hash, '#turn-3')
  }
  assert.equal(router.hasRoute('AiContentReview'), false)
})

const statsPermissions = [
  [entry('AiStatsCalls', 'calls'), 'calls'],
  [entry('AiStatsLatency', 'latency'), 'latency'],
  [entry('AiStatsErrors', 'errors'), 'errors'],
  [entry('AiStatsTokenCost', 'token-cost'), 'cost']
] as const

function statistics(children: AppRouteRecord[]): AppRouteRecord {
  return { ...entry('AiStats', 'stats'), children }
}

test('visible AI management menus follow the product order while custom entries retain their order', () => {
  const llm = entry('LLM', '/ai/llm')
  const models = { ...entry('AiModel', 'model'), children: [llm] }
  const digital = {
    ...entry('AiDigital', 'digital'),
    children: [{ ...entry('AiDigitalList', 'list'), component: '/ai/digital/list' }]
  }
  const stats = statistics([statsPermissions[0][0]])
  const records = conversation([turns])
  const first = entry('CustomFirst', 'custom-first')
  const second = entry('CustomSecond', 'custom-second')
  const customNames = new Set([first.name, second.name])
  const full = [stats, first, records, digital, second, group([rules, base]), models]
  const partial = [records, first, digital, stats, second, group([base])]

  for (const [tree, expected] of [
    [
      full,
      [
        'AiModel',
        'AiKnowledgeBase',
        'AiDigitalList',
        'AiDialogueConfig',
        'AiConversationRecords',
        'AiUsageStats'
      ]
    ],
    [partial, ['AiKnowledgeBase', 'AiDigitalList', 'AiConversationRecords', 'AiUsageStats']]
  ] as const) {
    const snapshot = structuredClone(tree)
    const result = aiMenuEntries([...tree])
    assert.deepEqual(
      result.filter((item) => !customNames.has(item.name)).map((item) => item.name),
      expected
    )
    assert.deepEqual(
      result.filter((item) => customNames.has(item.name)),
      [first, second]
    )
    assert.deepEqual(tree, snapshot)
  }
})

test('AI usage is one direct menu right after records, or configuration when records are unavailable', () => {
  const stats = statistics(statsPermissions.map(([child]) => child))
  const unrelated = entry('Other', 'other')
  const records = conversation([sessions])
  const config = group([base, rules])
  for (const [tree, names] of [
    [
      [stats, records, unrelated, config],
      ['Other', 'AiKnowledgeBase', 'AiDialogueConfig', 'AiConversationRecords', 'AiUsageStats']
    ],
    [
      [stats, unrelated, config],
      ['Other', 'AiKnowledgeBase', 'AiDialogueConfig', 'AiUsageStats']
    ],
    [
      [stats, unrelated, records],
      ['Other', 'AiConversationRecords', 'AiUsageStats']
    ]
  ] as const) {
    const before = structuredClone(tree)
    const entries = aiMenuEntries([...tree])
    assert.deepEqual(
      entries.map((item) => item.name),
      names
    )
    const page = entries.find((item) => item.name === 'AiUsageStats')!
    assert.equal(page.path, '/ai/stats')
    assert.equal(page.component, '/ai/stats')
    assert.equal(page.meta.title, 'AI 使用统计')
    assert.deepEqual(page.meta.usageStatsAccess, ['calls', 'latency', 'errors', 'cost'])
    assert.equal(page.children, undefined)
    assert.deepEqual(tree, before)
  }
})

test('stats directory alone grants no analytics; custom children keep their original URLs', () => {
  assert.deepEqual(aiMenuEntries([statistics([])]), [])
  assert.deepEqual(usageStatsRedirects(), [])
  const extension = entry('StatsExtension', 'custom')
  const [usage, custom] = aiMenuEntries([statistics([extension, statsPermissions[0][0]])])
  assert.equal(usage.name, 'AiUsageStats')
  assert.deepEqual(custom, { ...extension, path: '/ai/stats/custom' })
})

test('each stats grant permits only its dimension and original bookmark, including the retired cost page', async () => {
  for (const [child, dimension] of statsPermissions) {
    const [usage, ...other] = aiMenuEntries([statistics([child])])
    assert.deepEqual(other, [])
    assert.deepEqual(usage.meta.usageStatsAccess, [dimension])
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: usage.path, name: usage.name, component: {} },
        ...usageStatsRedirects(usage.meta.usageStatsAccess)
      ]
    })
    for (const [otherChild] of statsPermissions) {
      assert.equal(router.hasRoute(String(otherChild.name)), child.name === otherChild.name)
    }
    await router.push(`/ai/stats/${child.path}?school=3#details`)
    assert.equal(router.currentRoute.value.name, 'AiUsageStats')
    assert.equal(router.currentRoute.value.fullPath, '/ai/stats?school=3#details')
  }
})
test('platform model managers see the embedding model beside the chat model', () => {
  const chat = { ...entry('LLM', '/ai/llm'), component: '/ai/llm' }
  const model = { ...entry('AiModel', '/ai/model'), children: [chat] }
  assert.equal(aiMenuEntries([model], true)[0].children?.[1]?.path, '/ai/model/embedding')
  assert.deepEqual(aiMenuEntries([model], false)[0].children, [chat])
  assert.deepEqual(aiMenuEntries([{ ...model, children: [] }], true)[0].children, [])
})
