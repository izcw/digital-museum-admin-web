import { uiText } from '@/locales/labels'
import type { DashboardData, Slice, TurnDay } from '@/api/dashboard'

const number = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 1 })
export const format = (n: number | null) => (n === null ? '—' : number.format(n))
export const percentage = (n: number, total: number) =>
  total ? Math.round((n / total) * 1000) / 10 : 0
export const ratio = (n: number, total: number) =>
  total ? format(percentage(n, total)) + '%' : '—'
const chinaTime = (milliseconds: number) => new Date(milliseconds + 8 * 3600000)
export const timeInChina = (stamp: string) =>
  chinaTime(Date.parse(stamp)).toISOString().slice(5, 19).replace('T', ' ')

export function greetingInChina(now: number) {
  const hour = chinaTime(now).getUTCHours()
  if (hour < 6 || hour >= 18) return uiText('晚上好')
  if (hour < 9) return uiText('早上好')
  if (hour < 11) return uiText('上午好')
  if (hour < 13) return uiText('中午好')
  return uiText('下午好')
}

export function turnTotals(points: TurnDay[]) {
  return points.reduce(
    (sum, day) => ({
      turns: sum.turns + day.turns,
      terminal: sum.terminal + day.terminal,
      debug: sum.debug + day.debug,
      archive: sum.archive + day.archive
    }),
    { turns: 0, terminal: 0, debug: 0, archive: 0 }
  )
}

// The API supplies a bucket for every day, including today and days without activity.
export function turnProfile(points: TurnDay[]) {
  const totals = turnTotals(points)
  const peak = points.reduce<TurnDay | undefined>(
    (best, day) => (!best || day.turns > best.turns ? day : best),
    undefined
  )
  return {
    ...totals,
    average: points.length ? totals.turns / points.length : null,
    peak
  }
}

export function latestLoad(points: NonNullable<DashboardData['load']>['minutes']) {
  for (let i = points.length - 1; i >= 0; i--) {
    const point = points[i]
    if (point.cpu !== null || point.gpu !== null) return point
  }
}

export const usagePercent = (value: number | null) => (value === null ? '—' : format(value) + '%')

export function categories(slices: Slice[], total: number) {
  const rest = total - slices.reduce((sum, entry) => sum + entry.value, 0)
  const localized = slices.map((entry) => ({ ...entry, name: uiText(entry.name) }))
  return rest > 0 ? [...localized, { name: uiText('其余分类'), value: rest }] : localized
}

export function summaryCards(d: DashboardData) {
  const cards: { label: string; value: string; icon: string; route: string }[] = []
  const today = d.activity?.calls?.series.at(-1)
  if (d.schools)
    cards.push({
      label: '接入学校',
      value: format(d.schools.total),
      icon: 'ri:school-line',
      route: 'SchoolList'
    })
  if (d.devices)
    cards.push({
      label: '在线设备 / 总数',
      value: format(d.devices.online) + ' / ' + format(d.devices.total),
      icon: 'ri:computer-line',
      route: 'DeviceList'
    })
  if (today)
    cards.push({
      label: '今日问答·含调试',
      value: format(today.turns),
      icon: 'ri:chat-voice-line',
      route: 'AiConversationRecords'
    })
  if (d.guides)
    cards.push({
      label: '数字人',
      value: format(d.guides.total),
      icon: 'ri:user-voice-line',
      route: 'AiDigitalList'
    })
  if (d.collections)
    cards.push({
      label: '已发布藏品',
      value: format(d.collections.published),
      icon: 'ri:ancient-gate-line',
      route: 'Collect'
    })
  if (d.notices)
    cards.push({
      label: '未读通知',
      value: format(d.notices.unread),
      icon: 'ri:notification-3-line',
      route: 'NotificationInbox'
    })
  return cards
}

const sectionNames: Record<string, string> = {
  activity: '问答',
  schools: '学校',
  admins: '学校管理员',
  devices: '设备',
  load: '设备负载',
  tags: '分组',
  types: '设备型号',
  identities: '设备身份',
  releases: '版本更新',
  alerts: '告警',
  notices: '通知',
  models: '模型',
  knowledge: '知识库',
  index: '检索索引',
  guides: '数字人',
  rules: '对话规则',
  scripts: '对话脚本',
  collections: '藏品',
  user: '用户',
  role: '角色',
  menu: '菜单',
  operations: '操作日志',
  logins: '登录日志',
  personal: '我的登录'
}

export const issueText = (keys: string[]) =>
  keys.map((k) => uiText(sectionNames[k] || '部分模块')).join(uiText('、'))
