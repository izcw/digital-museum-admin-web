import assert from 'node:assert/strict'
import { test } from 'node:test'
import { nextTick, shallowRef } from 'vue'
import { useListPagination } from '../src/hooks/core/useListPagination'
import {
  actionColumnWidth,
  fixedColumnLayout,
  orderedColumnChecks
} from '../src/utils/table/columnLayout'

test('操作列沿用用户管理双按钮宽度，每多一个按钮只增加图标和间距', () => {
  assert.equal(actionColumnWidth(2), 120)
  for (let count = 1; count < 5; count++) {
    assert.equal(actionColumnWidth(count + 1) - actionColumnWidth(count), 34 + 10)
  }
})

test('按表格可见宽度决定固定方式，模型名称和连接状态不能遮挡表格中间的时间列', () => {
  const columns = [
    { prop: 'name', minWidth: 180, fixed: 'left' },
    { prop: 'updatedAt', width: 172 },
    { prop: 'connection', width: 140, fixed: 'right' },
    { prop: 'operation', width: actionColumnWidth(4), fixed: 'right' }
  ] as const
  assert.equal(fixedColumnLayout(columns, 968), 'all')
  assert.equal(fixedColumnLayout(columns, 409), 'operation')
  assert.equal(fixedColumnLayout(columns, 319), 'none')
  assert.equal(fixedColumnLayout(columns, 968), 'all')
})

test('窄屏保留短操作列，放开较长的版本操作列和型号管理的左侧固定列', () => {
  const singleAction = (count: number) =>
    fixedColumnLayout([{ prop: 'operation', fixed: 'right', width: actionColumnWidth(count) }], 319)
  assert.equal(singleAction(2), 'all')
  assert.equal(singleAction(5), 'none')
  assert.equal(
    fixedColumnLayout(
      [
        { type: 'globalIndex', fixed: 'left', width: 70 },
        { prop: 'image', fixed: 'left', width: '100px' },
        { prop: 'modelCode', fixed: 'left', minWidth: 140 },
        { prop: 'modelName', fixed: 'left', minWidth: 220 },
        { prop: 'operation', fixed: 'right', width: actionColumnWidth(2) }
      ],
      319
    ),
    'operation'
  )
})
test('列设置按当前可见字段应用，不能还原无权限的列或打乱固定列', () => {
  const source = [
    { prop: 'selection', type: 'selection' },
    { prop: 'name', label: '标签' },
    { prop: 'remark', label: '备注' },
    { prop: 'operation', label: '操作', fixed: 'right' }
  ] as const
  const saved = [
    { prop: 'operation' },
    { prop: 'remark', visible: false },
    { prop: 'private' },
    { prop: 'name' }
  ]
  const checks = orderedColumnChecks([...source], saved)
  assert.deepEqual(
    checks.map((c) => c.prop),
    ['selection', 'remark', 'name', 'operation']
  )
  assert.deepEqual(
    checks.filter((c) => c.visible).map((c) => c.prop),
    ['selection', 'name', 'operation']
  )
  assert.deepEqual(
    orderedColumnChecks([...source], []).map((c) => c.prop),
    source.map((c) => c.prop)
  )
})

test('卡片和监控分页按用户管理每页 20 条起步，修改条数返回首页', () => {
  const rows = shallowRef(Array.from({ length: 43 }, (_, i) => i + 1))
  const { page, pageSize, pagedRows } = useListPagination(rows)
  assert.equal(pageSize.value, 20)
  assert.deepEqual(pagedRows.value, rows.value.slice(0, 20))
  page.value = 3
  assert.deepEqual(pagedRows.value, [41, 42, 43])
  pageSize.value = 10
  assert.equal(page.value, 1)
  assert.deepEqual(pagedRows.value, rows.value.slice(0, 10))
  page.value = 5
  assert.deepEqual(pagedRows.value, [41, 42, 43])
})

test('实时数据变动保留有效页，末页清空回退到最后一页，空列表仍能恢复', async () => {
  const rows = shallowRef(Array.from({ length: 41 }, (_, i) => i))
  const { page, pagedRows } = useListPagination(rows)
  page.value = 3
  rows.value = [...rows.value, 41]
  await nextTick()
  assert.equal(page.value, 3)
  assert.deepEqual(pagedRows.value, [40, 41])
  rows.value = rows.value.slice(0, 40)
  await nextTick()
  assert.equal(page.value, 2)
  assert.deepEqual(pagedRows.value, rows.value.slice(20))
  rows.value = []
  await nextTick()
  assert.equal(page.value, 1)
  assert.equal(pagedRows.value.length, 0)
  rows.value = [90]
  await nextTick()
  assert.deepEqual(pagedRows.value, [90])
})
