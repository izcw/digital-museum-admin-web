import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createMemoryHistory, createRouter, type RouteRecordRaw } from 'vue-router'
import { RouteTransformer } from '../src/router/core/RouteTransformer'
import { RoutePermissionValidator } from '../src/router/core/RoutePermissionValidator'
import { availablePlans, dashboardGroups, resolveFilter } from '../src/views/dashboard/groups'
import {
  categories,
  format,
  greetingInChina,
  latestLoad,
  percentage,
  ratio,
  summaryCards,
  timeInChina,
  turnProfile,
  turnTotals,
  usagePercent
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

test('问候语与仪表盘更新时间使用相同的北京时间', () => {
  for (const [time, greeting] of [
    ['05:59', '晚上好'],
    ['06:00', '早上好'],
    ['09:00', '上午好'],
    ['11:00', '中午好'],
    ['13:00', '下午好'],
    ['18:00', '晚上好']
  ]) {
    const stamp = `2026-12-16T${time}:00+08:00`
    assert.equal(greetingInChina(Date.parse(stamp)), greeting)
    assert.equal(timeInChina(stamp), `12-16 ${time}:00`)
  }
})

const base: DashboardData = { asOf: '2026-12-15T16:00:00Z', days: 7, issues: [] }

test('学校仪表盘只显示本校可用分组，不展示模型、通知或平台管理入口', () => {
  const local = {
    ...base,
    schools: { total: 1, enabled: 1 },
    load: { minutes: [], hours: [] },
    devices: { total: 2, online: 1, offline: 1, unknown: 0 },
    collections: { total: 4, published: 3, treasured: 0, models: 0, printable: 0, categories: [] }
  }
  const groups = dashboardGroups(local, true)
  assert.deepEqual(
    groups.map((group) => group.name),
    ['devices', 'resources', 'schools']
  )
  assert.equal(groups.find((group) => group.name === 'resources')?.label, '内容管理')
  assert.deepEqual(
    summaryCards(local).map((card) => card.route),
    ['SchoolList', 'DeviceList', 'Collect']
  )
})

test('dashboard groups follow granted data and omit empty groups', () => {
  const visible = (data: Partial<DashboardData>, hasPlans = false) =>
    dashboardGroups({ ...base, ...data }, hasPlans).map((group) => group.name)
  assert.deepEqual(visible({}), [])
  assert.deepEqual(visible({ models: [], activity: { calls: { series: [], sessions: 0 } } }), [])
  assert.deepEqual(visible({ activity: { guides: [] } }), ['ai'])
  assert.deepEqual(
    visible({ activity: { latency: { ready: null, firstSound: null, firstText: null } } }),
    ['ai']
  )
  assert.deepEqual(visible({ personal: { total: 0, latest: null } }), ['system'])
  assert.deepEqual(visible({ tags: { total: 3 } }), ['devices'])
  const devices = { online: 0, offline: 0, unknown: 0, total: 0 }
  assert.deepEqual(visible({ devices, tags: { total: 3 } }), [])
  assert.deepEqual(
    visible({ devices: { ...devices, reporting: [{ key: 'aiService', reported: 0 }] } }),
    ['schools']
  )
  assert.deepEqual(
    visible({
      guides: { total: 0, scenes: 0, published: 0 },
      load: { minutes: [], hours: [] },
      index: { ready: 0, total: 0 },
      schools: { total: 1, enabled: 1 },
      notices: { total: 0, unread: 0, items: [] }
    }),
    ['ai', 'devices', 'resources', 'schools', 'system']
  )
})

test('all granted groups are visible by default and when a selected report disappears', () => {
  const partial = {
    ...base,
    user: { total: 2, enabled: 1 },
    guides: { total: 1, scenes: 0, published: 0 }
  }
  const granted = dashboardGroups(partial, false)
  assert.equal(resolveFilter(granted), 'all')
  assert.equal(resolveFilter(granted, 'system'), 'system')
  assert.equal(resolveFilter(granted, 'devices'), 'all')
  assert.equal(
    resolveFilter(dashboardGroups({ ...partial, user: undefined }, false), 'system'),
    'all'
  )
  assert.equal(resolveFilter([], 'ai'), 'all')
})

test('daily volumes include quiet days, retain the first peak and omit missing periods', () => {
  const days = [3, 0, 3, 1].map((turns, i) => ({
    day: '2026-12-0' + (i + 1),
    turns,
    debug: turns,
    terminal: 0,
    archive: 0
  }))
  const profile = turnProfile(days)
  assert.equal(profile.average, 1.75)
  assert.equal(profile.peak?.day, '2026-12-01')
  assert.equal(profile.peak?.turns, 3)
  assert.equal(turnProfile([days[1]]).average, 0)
  assert.equal(turnProfile([]).average, null)
  assert.equal(turnProfile([]).peak, undefined)
})

test('latest load uses one real interval, keeps a zero reading and leaves the other processor blank', () => {
  const points = [
    { time: '08:00', cpu: 40, gpu: 25.3 },
    { time: '08:01', cpu: 0, gpu: null },
    { time: '08:02', cpu: null, gpu: null }
  ]
  assert.equal(latestLoad(points), points[1])
  assert.equal(latestLoad([points[2]]), undefined)
  assert.equal(latestLoad([]), undefined)
  assert.equal(usagePercent(0), '0%')
  assert.equal(usagePercent(25.3), '25.3%')
  assert.equal(usagePercent(null), '—')
})

test('unavailable features do not add links or plans to a restricted dashboard', () => {
  const plans = availablePlans((name) => name === 'ContentTopic')
  assert.deepEqual(
    plans.map((plan) => plan.title),
    ['主题片段']
  )
  assert.deepEqual(
    availablePlans(() => false),
    []
  )
  assert.deepEqual(
    dashboardGroups(base, plans.length > 0).map((tab) => tab.name),
    ['schools']
  )
  assert.equal(availablePlans(() => true).length, 6)
})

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
