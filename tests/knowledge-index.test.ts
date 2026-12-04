import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import type { KnowledgeResource } from '../src/views/ai/shared/ai-store'
import {
  KNOWLEDGE_VECTOR_VERSION,
  knowledgeVectorSimilarity,
  readResourceDocument,
  vectorizeKnowledgeText
} from '../src/views/ai/knowledge/knowledge-documents'

test('the local index normalizes queries and compares Chinese and English terms', () => {
  const query = vectorizeKnowledgeText('丝绸 SILK')
  assert.deepEqual(vectorizeKnowledgeText('丝绸　ＳＩＬＫ'), query)
  for (const value of [query, vectorizeKnowledgeText('√∑')]) {
    assert.ok(value.indices.length > 0)
    assert.deepEqual(
      value.indices,
      Array.from(new Set(value.indices)).sort((a, b) => a - b)
    )
    assert.ok(Math.abs(knowledgeVectorSimilarity(value, value) - 1) < 1e-9)
  }
  assert.ok(
    knowledgeVectorSimilarity(query, vectorizeKnowledgeText('丝绸的英文是 silk')) >
      knowledgeVectorSimilarity(query, vectorizeKnowledgeText('the clock is blue'))
  )
  assert.deepEqual(vectorizeKnowledgeText(' '), { indices: [], values: [] })
})

test('old text records derive an index from completed content without indexing a draft or missing original', async () => {
  const row: KnowledgeResource = {
    id: 1,
    name: 'lesson.txt',
    type: 'text',
    directory: 'overview',
    size: '14 B',
    parseStatus: '已完成',
    chunks: 1,
    updatedAt: '2026-12-02',
    content: 'red blue yellow'
  }
  const before = await readResourceDocument(row)
  assert.equal(before.vectorVersion, KNOWLEDGE_VECTOR_VERSION)
  assert.deepEqual(before.vectors, before.segments.map(vectorizeKnowledgeText))
  const after = await readResourceDocument({ ...row, content: '织锦与丝绸' })
  assert.notDeepEqual(after.vectors, before.vectors)
  for (const invalid of [
    { ...row, parseStatus: '草稿' },
    { ...row, type: 'document', content: '共 56 页的文档说明' }
  ]) {
    const doc = await readResourceDocument(invalid)
    assert.equal(doc.vectors.length, 0)
    assert.equal(doc.vectorizedAt, undefined)
  }
})
