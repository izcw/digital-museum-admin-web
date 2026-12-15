import { isAxiosError } from 'axios'
import { ElMessage } from 'element-plus'
import { apiServerRequest } from './auth'

type Section =
  | 'deviceModels'
  | 'alerts'
  | 'notices'
  | 'readFlags'
  | 'knowledge'
  | 'profile'
  | 'debugVisits'
type Snapshot<T> = { scope: number; revision: number; value: T | null }
export function recordStore<T>(section: Section) {
  let state: Snapshot<T> | undefined
  let pending = Promise.resolve()
  const url = '/admin-data/records/' + section
  async function load(seed: T, initialize = true) {
    await pending
    const { data } = await apiServerRequest.get<Snapshot<T>>(url)
    if (!Number.isInteger(data?.revision)) throw new Error('未能读取后台数据')
    state = data
    if (data.revision === 0 && initialize) {
      try {
        await write(data, JSON.stringify(seed))
      } catch (error) {
        if (!isAxiosError(error) || error.response?.status !== 409) throw error
        state = (await apiServerRequest.get<Snapshot<T>>(url)).data
      }
    }
    return JSON.parse(JSON.stringify(state.value ?? seed)) as T
  }
  async function write(target: Snapshot<T>, json: string) {
    const body = new FormData()
    body.set(
      'record',
      JSON.stringify({ scope: target.scope, revision: target.revision, value: JSON.parse(json) })
    )
    const { data } = await apiServerRequest.put<{ revision: number }>(url, body)
    if (data?.revision !== target.revision + 1) throw new Error('保存未确认')
    target.revision = data.revision
    target.value = JSON.parse(json)
  }
  function save(value: T) {
    const target = state
    const json = JSON.stringify(value)
    const task = pending
      .then(async () => {
        if (!target || target !== state) throw new Error('数据尚未加载，请刷新')
        await write(target, json)
      })
      .catch((error) => {
        const message = isAxiosError(error) && error.response?.data?.message
        ElMessage.error(typeof message === 'string' ? message : '未能保存到数据库，请刷新后重试')
        throw error
      })
    pending = task.catch(() => {})
    return task
  }
  return { load, save, previous: () => structuredClone(state?.value) }
}
