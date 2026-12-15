import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createMemoryHistory, createRouter, type RouteRecordRaw } from 'vue-router'
import { RouteTransformer } from '../src/router/core/RouteTransformer'
import { RoutePermissionValidator } from '../src/router/core/RoutePermissionValidator'
import {
  categories,
  format,
  percentage,
  ratio,
  summaryCards,
  timeInChina,
  turnTotals
} from '../src/views/dashboard/metrics'
import type { AppRouteRecord } from '../src/types/router'
import type { DashboardData } from '../src/api/dashboard'

test('dashboard is a single first-level menu with three backwards compatible links', async () => {
  const menu: AppRouteRecord = {
    name: 'Dashboard',
    path: '/dashboard',
    component: '/dashboard',
    meta: { title: '仪表盘', fixedTab: true }
  }
  const screen = {}
  const loader = {
    loadLayout: () => ({}),
    load: (value: string) => {
      assert.equal(value, '/dashboard')
      return screen
    }
  }
  const route = new RouteTransformer(loader as never).transform(menu)
  const router = createRouter({ history: createMemoryHistory(), routes: [route as RouteRecordRaw] })
  assert.equal(menu.children, undefined)
  assert.ok(menu.meta.isFirstLevel)
  assert.equal(router.resolve('/dashboard').matched.at(-1)?.components?.default, screen)
  assert.equal(router.hasRoute('Console'), false)
  for (const old of ['analysis', 'console', 'ecommerce']) {
    const path = '/dashboard/' + old
    assert.equal(RoutePermissionValidator.hasPermission(path, []), false)
    await router.push({ path, query: { a: '1' } })
    assert.equal(router.currentRoute.value.path, '/dashboard')
    assert.equal(router.currentRoute.value.query.a, '1')
    assert.equal(router.currentRoute.value.name, 'Dashboard')
    assert.equal(router.currentRoute.value.meta.fixedTab, true)
  }
})

const base: DashboardData = { asOf: '2026-12-15T16:00:00Z', days: 7, issues: [] }
test('cards use the reports granted by the server, not placeholder values', () => {
  assert.deepEqual(summaryCards(base), [])
  const cards = summaryCards({
    ...base,
    schools: { enabled: 1, total: 2 },
    notices: { items: [], unread: 0, total: 8 }
  })
  assert.deepEqual(
    cards.map((c) => [c.route, c.value]),
    [
      ['SchoolList', '2'],
      ['NotificationInbox', '0']
    ]
  )
  assert.equal(timeInChina(base.asOf), '12-16 00:00:00')
  assert.equal(format(null), '—')
  assert.equal(format(0), '0')
  assert.equal(percentage(1, 3), 33.3)
  assert.equal(ratio(0, 0), '—')
  assert.equal(ratio(0, 2), '0%')
})
test('source counts and today totals do not turn debugging traffic into device usage', () => {
  const series = [
    { day: '2026-12-14', turns: 5, terminal: 0, debug: 4, archive: 1 },
    { day: '2026-12-15', turns: 3, terminal: 1, debug: 2, archive: 0 }
  ]
  assert.deepEqual(turnTotals(series), { turns: 8, terminal: 1, debug: 6, archive: 1 })
  const cards = summaryCards({ ...base, activity: { calls: { series, sessions: 3 } } })
  assert.equal(cards[0].value, '3')
  assert.match(cards[0].label, /含调试/)
})
test('the category chart includes categories outside the top four exactly once', () => {
  const data = [
    { name: '陶瓷', value: 4 },
    { name: '金属', value: 3 },
    { name: '书画', value: 2 },
    { name: '其他', value: 1 }
  ]
  assert.deepEqual(categories(data, 13).at(-1), { name: '其余分类', value: 3 })
  assert.equal(categories(data, 10).length, 4)
  assert.equal(categories([], 0).length, 0)
})
