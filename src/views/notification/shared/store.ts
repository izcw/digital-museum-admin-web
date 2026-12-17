import { recordStore } from '@/api/admin-data'
import { apiServerRequest } from '@/api/auth'
import { ref } from 'vue'

export const typeMeta = {
  offline: { label: '设备离线', type: 'danger', icon: 'ri:wifi-off-line' },
  restock: { label: '补货提醒', type: 'warning', icon: 'ri:box-3-line' },
  printing: { label: '3D 打印异常', type: 'danger', icon: 'ri:printer-line' },
  safety: { label: '安全告警', type: 'danger', icon: 'ri:shield-keyhole-line' },
  feedback: { label: '客户端反馈', type: 'primary', icon: 'ri:feedback-line' },
  other: { label: '其他告警', type: 'info', icon: 'ri:alarm-warning-line' }
} as const
export type NoticeType = keyof typeof typeMeta
export interface NoticeItem {
  id: string
  title: string
  content: string
  type: NoticeType
  device: string
  deviceId?: number | null
  code: string
  school?: string
  time: string
  unread: boolean
}
export const notices = ref<NoticeItem[]>([])
let account = ''
let flags = recordStore<Record<string, boolean>>('readFlags')
let read: Record<string, boolean> = {}
let revision = 0
let saving = 0
export async function loadNotices(key: string, refresh = false) {
  if (account !== key) {
    account = key
    flags = recordStore('readFlags')
    read = {}
    notices.value = []
    revision++
  } else if (!refresh && revision && notices.value.length) return
  if (!key || saving) return
  const version = ++revision
  const snapshot = recordStore<Record<string, boolean>>('readFlags')
  const [events, values] = await Promise.all([
    apiServerRequest.get<NoticeItem[]>('/admin-data/device-notices'),
    snapshot.load({}, false)
  ])
  if (version !== revision) return
  flags = snapshot
  read = values
  notices.value = events.data.map((item) => ({ ...item, unread: read[item.id] ?? true }))
}
export async function markNotices(items: NoticeItem[], unread: boolean) {
  const changes = items.filter((n) => n.unread !== unread)
  if (!changes.length) return
  const store = flags
  revision++
  saving++
  for (const n of changes) {
    n.unread = unread
    read[n.id] = unread
  }
  try {
    await store.save(read)
  } catch (error) {
    if (store === flags) {
      read = store.previous() ?? {}
      for (const n of notices.value) n.unread = read[n.id] ?? true
    }
    throw error
  } finally {
    saving--
  }
}
