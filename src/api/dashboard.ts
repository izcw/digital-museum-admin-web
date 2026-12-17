import { apiServerRequest } from './auth'

export type PeriodDays = 7 | 14 | 30
type Total = { total: number }
type Managed = Total & { enabled: number }
type DailyLog = Total & { day: string; success: number }
export type TurnDay = {
  day: string
  turns: number
  terminal: number
  debug: number
  archive: number
}
export type Slice = { name: string; value: number }
export type Hardware =
  | 'printer3d'
  | 'rewardDispenser'
  | 'teachingService'
  | 'contentService'
  | 'aiService'
export type AlertSeverity = 'critical' | 'warning' | 'info'
export type AlertState = 'pending' | 'processing' | 'resolved'
export type NoticeKind = import('@/views/notification/shared/store').NoticeType
export type ModelPurpose = 'chat' | 'tts' | 'vector'

// Sections are omitted when outside the caller's grants, or when listed in issues.
export interface DashboardData {
  asOf: string
  days: PeriodDays
  issues: string[]
  schools?: Managed
  admins?: Managed
  devices?: Total & {
    online: number
    offline: number
    unknown: number
    reporting?: { key: Hardware; reported: number }[]
    distribution?: (Total & { name: string; online: number })[]
  }
  tags?: Total
  types?: Total
  identities?: Total & { blocked: number }
  load?: Record<'hours' | 'minutes', { time: string; cpu: number | null; gpu: number | null }[]>
  releases?: Total & {
    versions: number
    tasks: number
    releasing: number
    installed: number
    failed: number
    pending: number
  }
  alerts?: {
    pending: number
    processing: number
    resolved: number
    examples: number
    items: {
      title: string
      time: string
      severity: AlertSeverity
      status: AlertState
      demo: boolean
    }[]
  }
  notices?: Total & {
    unread: number
    items: { title: string; time: string; type: NoticeKind; unread: boolean }[]
  }
  activity?: {
    calls?: { series: TurnDay[]; sessions: number }
    guides?: { name: string; turns: number }[]
    outcomes?: {
      completed: number
      failed: number
      speechFailed: number
      blocked: number
      cancelled: number
      other: number
    }
    latency?: { ready: number | null; firstText: number | null; firstSound: number | null }
    cost?: {
      tokens: number | null
      tokenTurns: number
      amount: number | null
      costTurns: number
      partial: number
    }
  }
  models?: (Managed & { purpose: ModelPurpose; configured: number })[]
  knowledge?: Total & { tags: number }
  guides?: Total & { scenes: number; published: number }
  rules?: Total
  scripts?: Total
  index?: Total & { ready: number }
  collections?: Total & {
    published: number
    treasured: number
    models: number
    printable: number
    categories: Slice[]
  }
  user?: Managed
  role?: Managed
  menu?: Managed
  logins?: DailyLog[]
  operations?: DailyLog[]
  personal?: Total & { latest: string | null }
}

export async function fetchDashboard(days: PeriodDays, signal: AbortSignal) {
  const { data } = await apiServerRequest.get<DashboardData>('/admin-data/dashboard', {
    params: { days },
    signal,
    timeout: 20000
  })
  if (
    data?.days !== days ||
    !Array.isArray(data.issues) ||
    !Number.isFinite(Date.parse(data.asOf))
  ) {
    throw new Error('未能读取仪表盘数据')
  }
  return data
}
