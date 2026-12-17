import { computed, shallowRef, watch } from 'vue'
import { useUserStore } from '@/store/modules/user'
import deviceImage1 from '@imgs/device/device-01.png'
import { recordStore } from '@/api/admin-data'
import { apiServerRequest } from '@/api/auth'
import type { TelemetrySnapshot } from '../monitor/telemetry-data'
import deviceImage2 from '@imgs/device/device-02.png'
import deviceImage3 from '@imgs/device/device-03.png'

export type EnableStatus = 'enabled' | 'disabled'
export type OnlineStatus = 'online' | 'offline' | 'unknown'
export type PowerStatus = 'on' | 'off' | 'unknown'
export type ScreenOrientation = 'landscape' | 'portrait'

export interface DeviceModel {
  id: number
  modelCode: string
  modelName: string
  image: string
  manufacturer: string
  operatingSystem: string
  cpu: string
  memory: string
  storage: string
  screenSize?: number
  resolution: string
  orientation: ScreenOrientation
  touchSupported: boolean
  status: EnableStatus
  remark: string
  createdAt: string
  updatedAt: string
}

export interface DeviceTag {
  id: number
  name: string
  code: string
  status: EnableStatus
  remark: string | null
  deviceCount: number
  updatedAt: string
}
export const deviceTags = ref<DeviceTag[]>([])
export async function loadDeviceTags() {
  deviceTags.value = (
    await apiServerRequest.get<DeviceTag[]>('/devices/tags', { timeout: 15000 })
  ).data
}
export interface Device {
  telemetry?: TelemetrySnapshot
  freshness?: 'fresh' | 'delayed' | 'stale' | 'unknown'
  tagIds?: number[]
  tags?: DeviceTag[]
  id: number
  deviceCode: string
  deviceName: string
  serialNumber: string
  modelId: number
  groupId?: number
  schoolId?: number | null
  schoolName?: string
  source?: 'manual' | 'registered'
  location: string
  status: EnableStatus
  onlineStatus: OnlineStatus
  powerStatus: PowerStatus
  lastHeartbeatAt?: string
  lastOnlineAt?: string
  registeredAt?: string
  activatedAt?: string
  ipAddress: string
  macAddress: string
  clientVersion: string
  systemVersion: string
  remark: string
  createdAt: string
  updatedAt: string
}

export type DeviceModelMutation = Omit<DeviceModel, 'id' | 'createdAt' | 'updatedAt'>
export type DeviceMutation = Omit<
  Device,
  | 'id'
  | 'schoolName'
  | 'source'
  | 'tags'
  | 'onlineStatus'
  | 'powerStatus'
  | 'lastHeartbeatAt'
  | 'lastOnlineAt'
  | 'registeredAt'
  | 'activatedAt'
  | 'createdAt'
  | 'updatedAt'
>

const now = () => new Date().toISOString()

export const deviceModels = ref<DeviceModel[]>([
  {
    id: 1,
    modelCode: 'DM-55-A01',
    modelName: '55 英寸卧式触控一体机',
    image: deviceImage1,
    manufacturer: '数字文博科技',
    operatingSystem: 'Windows 11 IoT',
    cpu: 'Intel Core i5-1240P',
    memory: '16 GB',
    storage: '512 GB SSD',
    screenSize: 55,
    resolution: '3840×2160',
    orientation: 'landscape',
    touchSupported: true,
    status: 'enabled',
    remark: '展厅互动查询设备',
    createdAt: '2026-08-16T09:20:00+08:00',
    updatedAt: '2026-09-01T15:10:00+08:00'
  },
  {
    id: 2,
    modelCode: 'DM-43-V02',
    modelName: '43 英寸立式导览一体机',
    image: deviceImage2,
    manufacturer: '数字文博科技',
    operatingSystem: 'Android 13',
    cpu: 'RK3588',
    memory: '8 GB',
    storage: '128 GB',
    screenSize: 43,
    resolution: '2160×3840',
    orientation: 'portrait',
    touchSupported: true,
    status: 'enabled',
    remark: '场馆导览及活动宣传',
    createdAt: '2026-08-18T10:30:00+08:00',
    updatedAt: '2026-09-02T10:05:00+08:00'
  },
  {
    id: 3,
    modelCode: 'DM-32-I01',
    modelName: '32 英寸信息发布屏',
    image: deviceImage3,
    manufacturer: '云屏智能',
    operatingSystem: 'Android 12',
    cpu: 'RK3568',
    memory: '4 GB',
    storage: '64 GB',
    screenSize: 32,
    resolution: '1920×1080',
    orientation: 'landscape',
    touchSupported: false,
    status: 'disabled',
    remark: '旧版型号，停止新增部署',
    createdAt: '2026-07-08T14:00:00+08:00',
    updatedAt: '2026-08-28T17:20:00+08:00'
  }
])

export const devices = ref<Device[]>([])
const deviceRequests = new Map<number, Promise<Device>>()

const nextId = (records: Array<{ id: number }>) =>
  Math.max(0, ...records.filter((item) => item.id < 1_000_000_000).map((item) => item.id)) + 1

export async function loadDevices() {
  devices.value = (await apiServerRequest.get<Device[]>('/devices', { timeout: 15000 })).data
}
export async function loadDevice(id: number) {
  const pending = deviceRequests.get(id)
  if (pending) return pending
  const request = apiServerRequest
    .get<Device>('/devices/' + id, { timeout: 15000 })
    .then(({ data: device }) => {
      const exists = devices.value.some((item) => item.id === id)
      devices.value = exists
        ? devices.value.map((item) => (item.id === id ? device : item))
        : [device, ...devices.value]
      return device
    })
    .finally(() => deviceRequests.delete(id))
  deviceRequests.set(id, request)
  return request
}

export const getModelName = (modelId: number) =>
  deviceModels.value.find((item) => item.id === modelId)?.modelName ?? '未分配型号'

const bundledImages = [deviceImage1, deviceImage2, deviceImage3]
export function resolveImage(src?: string) {
  // 预置图片可能保存自开发环境或旧构建，使用本次打包后的地址。
  const match = src?.match(
    /^(?:\/src\/assets\/images\/device|\/assets)\/device-0([1-3])(?:-[\w-]+)?\.png$/
  )
  return match ? bundledImages[Number(match[1]) - 1] : src || ''
}

export const getModelImage = (modelId: number) =>
  resolveImage(deviceModels.value.find((item) => item.id === modelId)?.image)

/** 设备列表和监控共用。学校只取本校设备 ID 对应的图片，不加载平台型号。 */
export function useDeviceImages() {
  const user = useUserStore()
  const schoolImages = shallowRef(new Map<number, string>())
  let request = 0

  async function refreshImages() {
    const current = ++request
    const schoolId = user.info.schoolId
    if (!schoolId) return
    try {
      const { data } = await apiServerRequest.get<{ ids: number[]; image: string }[]>(
        '/admin-data/school-device-images',
        { timeout: 15000 }
      )
      if (current !== request || schoolId !== user.info.schoolId) return
      const images = new Map<number, string>()
      for (const group of data) {
        const src = resolveImage(group.image)
        for (const id of group.ids) images.set(id, src)
      }
      schoolImages.value = images
    } catch {
      // 图片不可用时保留设备和遥测数据。
      if (current === request) schoolImages.value = new Map()
    }
  }

  // 心跳只更新设备状态，设备清单或学校变化时才重新加载图片。
  watch(
    () => user.info.schoolId && [user.info.schoolId, ...devices.value.map((d) => d.id)].join('/'),
    () => {
      schoolImages.value = new Map()
      if (devices.value.length) void refreshImages()
    },
    { immediate: true }
  )
  const images = computed(() =>
    user.info.schoolId
      ? schoolImages.value
      : new Map(devices.value.map((d) => [d.id, getModelImage(d.modelId)]))
  )
  return { deviceImage: (id: number) => images.value.get(id), refreshImages }
}

export const getModelDeviceCount = (modelId: number) =>
  devices.value.filter((item) => item.modelId === modelId).length

const modelRecords = recordStore<DeviceModel[]>('deviceModels')
const initialDeviceModels = JSON.parse(JSON.stringify(deviceModels.value))
export async function loadDeviceModels(initialize = true) {
  deviceModels.value = await modelRecords.load(initialDeviceModels, initialize)
}
export const saveDeviceModel = async (payload: DeviceModelMutation, id?: number) => {
  const rows: DeviceModel[] = JSON.parse(JSON.stringify(deviceModels.value))
  const currentTime = now()
  if (id) {
    const target = rows.find((item) => item.id === id)
    if (target) Object.assign(target, payload, { updatedAt: currentTime })
  } else
    rows.unshift({
      ...payload,
      id: nextId(deviceModels.value),
      createdAt: currentTime,
      updatedAt: currentTime
    })
  await modelRecords.save(rows)
  deviceModels.value = rows
}

export const removeDeviceModel = async (id: number) => {
  const rows = deviceModels.value.filter((item) => item.id !== id)
  await modelRecords.save(rows)
  deviceModels.value = rows
}

export const deviceSchools = ref<
  Array<{ id: number; name: string; code: string; status: EnableStatus }>
>([])
export async function loadDeviceSchools() {
  const { data } = await apiServerRequest.get<typeof deviceSchools.value>('/devices/schools', {
    timeout: 15000
  })
  deviceSchools.value = data
}
export async function bindDeviceSchool(id: number, schoolId?: number | null) {
  await apiServerRequest.patch(
    `/devices/${id}/school`,
    { schoolId: schoolId ?? null },
    { timeout: 15000 }
  )
}
export const saveDevice = async (payload: Partial<DeviceMutation>, id?: number) => {
  const data = { ...payload, schoolId: payload.schoolId ?? null }
  if (id) await apiServerRequest.patch(`/devices/${id}`, data, { timeout: 15000 })
  else await apiServerRequest.post('/devices', data, { timeout: 15000 })
}

export const updateDevicePower = (id: number, powerStatus: PowerStatus) => {
  const target = devices.value.find((item) => item.id === id)
  if (!target) return
  target.powerStatus = powerStatus
  target.onlineStatus = powerStatus === 'on' ? 'online' : 'offline'
  target.updatedAt = now()
}

export const removeDevice = async (id: number) => {
  await apiServerRequest.delete(`/devices/${id}`, { timeout: 15000 })
  devices.value = devices.value.filter((item) => item.id !== id)
}

export async function resetDeviceConnection(
  id: number
): Promise<{ reset: true; serialNumber: string }> {
  return (
    await apiServerRequest.post<{ reset: true; serialNumber: string }>(
      `/devices/${id}/reset-connection`,
      undefined,
      { timeout: 15000 }
    )
  ).data
}
