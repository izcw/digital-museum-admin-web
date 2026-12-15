import { uiText } from '@/locales/labels'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { isAxiosError } from 'axios'
import { apiServerRequest } from '@/api/auth'
import { aiState, type ConfigRow } from '../shared/ai-store'
import { libraryRevision, librarySnapshot, syncLibrary } from '../digital/detail/debug-knowledge'

type Progress = { id: string; total: number; ready: number; failure?: string }
type Totals = { total: number; ready: number; failure?: string }

function message(error: unknown) {
  return isAxiosError(error) && typeof error.response?.data?.message === 'string'
    ? error.response.data.message
    : error instanceof Error
      ? error.message
      : uiText('请求失败')
}
async function snapshotHash(snapshot: Awaited<ReturnType<typeof librarySnapshot>>) {
  if (!crypto.subtle) return ''
  const bytes = new TextEncoder().encode(JSON.stringify([snapshot.name, snapshot.documents]))
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), (b) =>
    b.toString(16).padStart(2, '0')
  ).join('')
}

export function useLibraryVectors() {
  const totals = ref(new Map<number, Totals>())
  const configured = ref(false)
  const progressError = ref('')
  const errors = ref(new Map<number, string>())
  const dirty = ref(new Set<number>())
  const revisions = new Map<number, string>()
  const busy = ref(false)
  const loaded = ref(false)
  const pending = new Set<number>()
  let draining: Promise<void> | undefined
  let reading: Promise<void> | undefined
  let timer: ReturnType<typeof setInterval>
  let debounce: ReturnType<typeof setTimeout>

  async function readProgress() {
    try {
      const { data } = await apiServerRequest.get<{ configured: boolean; rows: Progress[] }>(
        '/content-vectors/progress/knowledge'
      )
      const next = new Map<number, Totals>()
      for (const row of data.rows) {
        const id = Number(row.id),
          entry = next.get(id) ?? { total: 0, ready: 0 }
        entry.total += row.total
        entry.ready += row.ready
        if (row.failure) entry.failure = row.failure
        next.set(id, entry)
      }
      totals.value = next
      configured.value = data.configured
      progressError.value = ''
      loaded.value = true
    } catch (error) {
      progressError.value = message(error)
    }
  }
  function refresh() {
    return (reading ??= readProgress().finally(() => {
      reading = undefined
    }))
  }
  const signatures = computed(
    () =>
      new Map(
        aiState.knowledge.map((b) => [
          b.id,
          JSON.stringify([b.name, b.status, aiState.resourcesByBase[b.id]])
        ])
      )
  )
  const isDisabled = (row: ConfigRow) => row.status !== 'enabled'
  function state(row: ConfigRow) {
    const entry = totals.value.get(row.id)
    if (isDisabled(row))
      return { status: 'skipped' as const, label: uiText('已停用 · 跳过'), type: 'info' as const }
    if (errors.value.has(row.id))
      return {
        status: 'failed' as const,
        label: uiText('向量化失败'),
        type: 'danger' as const,
        detail: errors.value.get(row.id)
      }
    if (progressError.value)
      return {
        status: 'unavailable' as const,
        label: uiText('状态读取失败'),
        type: 'danger' as const,
        detail: progressError.value
      }
    if (dirty.value.has(row.id))
      return {
        status: 'changed' as const,
        label: uiText('内容已修改 · 待更新'),
        type: 'warning' as const
      }
    if (!loaded.value)
      return { status: 'loading' as const, label: uiText('读取状态中'), type: 'info' as const }
    if (entry?.failure)
      return {
        status: 'failed' as const,
        label: uiText('向量化失败'),
        type: 'danger' as const,
        detail: entry.failure
      }
    if (entry && entry.ready === entry.total && entry.total > 0)
      return {
        status: 'ready' as const,
        label: uiText('已向量化'),
        type: 'success' as const,
        detail: uiText('{0} 个片段已就绪', entry.total)
      }
    if (entry && configured.value)
      return {
        status: entry.ready ? ('processing' as const) : ('pending' as const),
        label: entry.ready
          ? uiText('向量化中 {0}/{1}', entry.ready, entry.total)
          : uiText('等待向量化'),
        type: 'warning' as const
      }
    return {
      status: 'pending' as const,
      label: uiText('未向量化'),
      type: 'info' as const,
      detail: configured.value ? uiText('暂无已就绪片段') : uiText('请先配置向量模型')
    }
  }
  async function flush() {
    while (pending.size) {
      const id = pending.values().next().value!
      pending.delete(id)
      try {
        const expected = revisions.get(id) ?? (await libraryRevision(id))
        const snapshot = await librarySnapshot(id)
        if (expected !== (await snapshotHash(snapshot)) || !expected)
          revisions.set(id, await syncLibrary(id, expected, undefined, snapshot))
        else revisions.set(id, expected)
        if (!pending.has(id)) dirty.value.delete(id)
        errors.value.delete(id)
      } catch (error) {
        errors.value.set(id, message(error))
      }
    }
    await refresh()
  }
  async function drain() {
    do {
      await (draining ??= flush().finally(() => {
        draining = undefined
      }))
    } while (pending.size)
  }
  watch(signatures, (next, previous) => {
    for (const id of new Set([...next.keys(), ...previous.keys()]))
      if (next.get(id) !== previous.get(id)) {
        dirty.value.add(id)
        pending.add(id)
      }
    clearTimeout(debounce)
    debounce = setTimeout(() => void drain(), 400)
  })
  async function initialize() {
    await refresh()
    for (const base of aiState.knowledge) {
      try {
        const id = base.id,
          revision = await libraryRevision(id)
        if (revisions.has(id)) continue
        revisions.set(id, revision)
        if (!revision) {
          if (!isDisabled(base)) pending.add(id)
          continue
        }
        const digest = await snapshotHash(await librarySnapshot(id))
        if (digest && digest !== revision) {
          dirty.value.add(id)
          if (isDisabled(base)) pending.add(id)
        }
      } catch (error) {
        errors.value.set(base.id, message(error))
      }
    }
    if (pending.size) await drain()
  }
  let initialized: Promise<void> | undefined
  onMounted(() => {
    initialized = initialize()
    timer = setInterval(() => {
      if (!document.hidden) void refresh()
    }, 5000)
  })
  onUnmounted(() => {
    clearInterval(timer)
    clearTimeout(debounce)
    if (pending.size) void drain()
  })
  async function vectorize() {
    if (busy.value) return
    busy.value = true
    try {
      await initialized
      await refresh()
      if (progressError.value) throw Error(progressError.value)
      if (!configured.value) throw Error(uiText('请先在 AI 模型管理中配置向量模型。'))
      const enabled = aiState.knowledge.filter((b) => !isDisabled(b))
      for (const base of enabled) {
        const row = totals.value.get(base.id)
        if (!crypto.subtle || !row || dirty.value.has(base.id) || errors.value.has(base.id))
          pending.add(base.id)
      }
      await drain()
      const ids = enabled
        .filter((base) => {
          const row = totals.value.get(base.id)
          return !isDisabled(base) && row && row.ready < row.total
        })
        .map((base) => String(base.id))
      if (ids.length) await apiServerRequest.post('/content-vectors/knowledge/retry', { ids })
      const failed = enabled.filter((base) => errors.value.has(base.id)).length
      if (failed) ElMessage.warning(uiText('{0} 个知识库同步失败，请查看卡片提示', failed))
      else if (ids.length) ElMessage.success(uiText('已提交 {0} 个知识库的待处理片段', ids.length))
      else ElMessage.info(uiText('没有需要向量化的片段'))
      await refresh()
    } catch (error) {
      ElMessage.error(message(error))
    } finally {
      busy.value = false
    }
  }
  return { state, busy, vectorize }
}
