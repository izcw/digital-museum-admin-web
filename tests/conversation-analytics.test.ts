import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  count,
  duration,
  knownSum,
  money,
  turnAnalysis,
  usageBreakdown,
  usageTokens
} from '../src/views/ai/conversation/records/analytics'
import { excerptSignature, locateKnowledge } from '../src/views/ai/knowledge/knowledge-location'
import type { TurnDetailRecord } from '../src/api/conversation-records'

test('unknown measurements stay missing, while zero tokens, zero cost and instant playback remain valid', () => {
  assert.equal(knownSum([null, undefined, -5, NaN]), null)
  assert.equal(knownSum([0, null]), 0)
  assert.equal(duration(0), '0 ms')
  assert.equal(count(null), '—')
  assert.equal(money(0), '¥0.000000')
  assert.equal(usageTokens({ input: 5 }), null)
  assert.equal(usageTokens({ input: 5, output: 3, audio: 4, cached: 2 }), 8)
  assert.equal(usageTokens({ input: 5, output: 3, total: 9 }), 9)
})
test('billing breakdown includes separate recognizer, answer, related question, review and synthesis usage', () => {
  const measured = usageBreakdown({
    usage: { input: 100, output: 10, audio: 40, cached: 33, cost: 0.1 },
    asrUsage: { total: 20, cost: 0 },
    reviewUsage: { input: 3, output: 2, cost: 0.04 },
    relatedUsage: { total: 6, cost: null },
    speechCost: 0.02
  })
  assert.equal(measured.total, 141)
  assert.ok(Math.abs(measured.cost! - 0.16) < 1e-10)
  assert.equal(measured.costs.find((c) => c.label === '相关问题')?.value, null)
  assert.equal(measured.tokens.find((c) => c.label === '复核输入')?.value, 3)
  assert.equal(usageBreakdown({}).total, null)
})
test('legacy records only derive observed model timings, never playback or inferred cost', () => {
  const row = {
    trace: {
      totalMs: 1500,
      steps: [{ stage: '回答生成', inputTokens: 10, outputTokens: 5, durationMs: 880 }]
    }
  } as TurnDetailRecord
  const result = turnAnalysis(row)
  assert.equal(result.understanding, 880)
  assert.equal(result.firstSound, undefined)
  assert.equal(result.ready, undefined)
  assert.equal(usageBreakdown(result).total, 15)
  assert.equal(usageBreakdown(result).cost, null)
})
test('references resolve by stable ID within a library, then published path for old archives, never another library', () => {
  const libs = [
    { id: 1, name: '青铜' },
    { id: 2, name: '玉石' }
  ]
  const files = {
    '1': [{ id: 3, name: '新文件名', preview: '/knowledge-packs/a.md' }],
    '2': [{ id: 3, name: '同名' }]
  }
  assert.deepEqual(
    locateKnowledge({ libraryId: 1, resourceId: 3, document: '旧名' }, libs, files, true)?.query,
    { libraryId: '1', resourceId: '3' }
  )
  assert.deepEqual(
    locateKnowledge(
      { knowledgeBase: '青铜', documentId: '/knowledge-packs/a.md' },
      libs,
      files,
      true
    )?.query,
    { libraryId: '1', resourceId: '3' }
  )
  assert.equal(
    locateKnowledge({ libraryId: 1, resourceId: 42, document: '新文件名' }, libs, files, true),
    undefined
  )
  assert.equal(
    locateKnowledge({ knowledgeBase: '不存在', documentId: '3' }, libs, files, true),
    undefined
  )
  assert.deepEqual(locateKnowledge({ knowledgeBase: '玉石' }, libs, files, false)?.query, {
    libraryId: '2'
  })
  const archived = '漆层上的花瓣'
  const located = locateKnowledge(
    { libraryId: 1, resourceId: 3, chunkId: '3#12', excerpt: archived },
    libs,
    files,
    true
  )
  assert.deepEqual(located?.query, {
    libraryId: '1',
    resourceId: '3',
    segment: '12',
    excerptKey: excerptSignature(archived)
  })
  assert.equal(excerptSignature(archived + '。', archived.length), located?.query.excerptKey)
  assert.notEqual(excerptSignature('变化的原文'), located?.query.excerptKey)
})
