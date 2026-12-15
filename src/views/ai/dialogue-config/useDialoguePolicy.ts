import { uiText } from '@/locales/labels'
import { computed, ref, watch, type Ref } from 'vue'
import axios from 'axios'
import { ElMessage, ElMessageBox } from 'element-plus'
import { apiServerRequest } from '@/api/auth'
import { useUserStore } from '@/store/modules/user'
import { aiState, clone, type ConfigRow, type Kind } from '../shared/ai-store'
import { createDialoguePresets } from './presets'

interface Snapshot {
  revision: string
  rows: ConfigRow[]
  inherited: boolean
}
function validateSnapshot(data: Snapshot) {
  if (!data || !Array.isArray(data.rows) || typeof data.revision !== 'string')
    throw new Error(uiText('对话配置接口返回了无效数据'))
  return data
}
export function useDialoguePolicy(kind: Ref<Kind>) {
  const user = useUserStore()
  const scope = computed(() =>
    [user.getUserInfo.userId, user.getUserInfo.schoolId, kind.value].join('/')
  )
  const section = computed(() =>
    kind.value === 'prompt' ? 'rules' : kind.value === 'script' ? 'scripts' : null
  )
  const active = computed(() => section.value !== null)
  const rows = ref<ConfigRow[]>([]),
    revision = ref(''),
    error = ref(''),
    busy = ref(false)
  let request = 0
  async function load() {
    const token = ++request
    revision.value = ''
    rows.value = []
    error.value = ''
    if (!section.value) return
    busy.value = true
    try {
      const { data } = await apiServerRequest.get<Snapshot>('/dialogue-policy/' + section.value)
      if (request === token) {
        validateSnapshot(data)
        rows.value = data.rows
        revision.value = data.revision
      }
    } catch {
      if (request === token) error.value = uiText('对话配置加载失败，请检查连接和访问权限。')
    } finally {
      if (request === token) busy.value = false
    }
  }
  watch(scope, load, { immediate: true })
  async function commit(next: ConfigRow[]) {
    if (!revision.value || busy.value || !section.value) return false
    const token = ++request
    busy.value = true
    try {
      const { data } = await apiServerRequest.put<Snapshot>('/dialogue-policy/' + section.value, {
        revision: revision.value,
        rows: next
      })
      if (request !== token) return false
      validateSnapshot(data)
      rows.value = data.rows
      revision.value = data.revision
      if (section.value === 'scripts') window.dispatchEvent(new Event('dialogue-scripts-saved'))
      return true
    } catch (cause) {
      if (request !== token) return false
      if (axios.isAxiosError(cause) && cause.response?.status === 409) {
        revision.value = ''
        error.value = uiText('配置已被其他管理员修改，请重新加载后编辑。')
      }
      ElMessage.error(
        error.value ||
          (axios.isAxiosError(cause) && typeof cause.response?.data?.message === 'string'
            ? cause.response.data.message
            : uiText('保存失败，请重试。'))
      )
      return false
    } finally {
      if (request === token) busy.value = false
    }
  }
  const legacyRows = computed(() => (kind.value === 'prompt' ? aiState.prompt : aiState.script))
  const canImport = computed(() => {
    if (revision.value !== 'defaults' || !section.value) return false
    const base = createDialoguePresets()[kind.value === 'prompt' ? 'prompt' : 'script']
    const legacy = legacyRows.value
    return (
      legacy.some((row) => {
        const original = base.find((r) => r.id === row.id)
        return (
          !original ||
          [
            'name',
            'content',
            'variableDefs',
            'releases',
            'status',
            'event',
            'scope',
            'digitalId',
            'spokenContent'
          ].some((k) => JSON.stringify(row[k]) !== JSON.stringify(original[k]))
        )
      }) || base.some((r) => r.id <= 7 && !legacy.some((old) => old.id === r.id))
    )
  })
  async function importLegacy() {
    if (!canImport.value) return
    try {
      await ElMessageBox.confirm(
        uiText('将此浏览器中的旧配置保存到当前管理范围？请确认这些规则和话术属于当前学校。'),
        uiText('导入本地配置'),
        { type: 'warning' }
      )
    } catch {
      return
    }
    const next = clone(legacyRows.value)
    if (kind.value === 'script')
      for (const preset of rows.value) {
        if (
          preset.id < 8 ||
          next.some((row) => row.event === preset.event && row.scope === 'global')
        )
          continue
        next.push({ ...clone(preset), id: Math.max(0, ...next.map((r) => r.id)) + 1 })
      }
    if (await commit(next)) ElMessage.success(uiText('对话配置已导入'))
  }
  return { active, scope, rows, revision, error, busy, load, commit, canImport, importLegacy }
}
