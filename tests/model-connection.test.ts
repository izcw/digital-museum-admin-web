import assert from 'node:assert/strict'
import { test } from 'node:test'
import { h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import type { ConnectionResult } from '../src/api/ai-models'
import { connectionStatusColumn } from '../src/views/ai/shared/model-connection'

test('all model lists show the same status column and read the current result per row', async () => {
  const results = new Map<number, ConnectionResult | 'pending'>()
  const column = connectionStatusColumn<number>((id) => results.get(id))
  const render = (id: number) => renderToString(h('div', [column.formatter!(id)]))
  assert.equal(column.label, '连接状态')
  assert.equal(column.fixed, 'right')
  assert.equal(await render(1), '<div>-</div>')
  results.set(1, 'pending')
  assert.equal(await render(1), '<div>测试中…</div>')
  results.set(1, { ok: true, latencyMs: 325, message: '1024 维' })
  results.set(2, { ok: false, message: '请求失败' })
  const success = await render(1)
  assert.match(success, /el-tag--success/)
  assert.match(success, /成功 · 325 ms/)
  assert.match(success, /title="1024 维"/)
  const failure = await render(2)
  assert.match(failure, /el-tag--danger/)
  assert.match(failure, /title="请求失败"/)
  assert.match(failure, />失败</)
  assert.doesNotMatch(failure, / ms/)
  results.set(2, { ok: false, latencyMs: 0, message: '拒绝连接' })
  assert.match(await render(2), /失败 · 0 ms/)
})
