<template>
  <section class="report-device" :aria-label="uiText('上报设备')" v-loading="loading">
    <div class="identity">
      <div class="photo"><DevicePhoto :key="notice.code" :src="image" :alt="name" /></div>
      <div class="identity-copy">
        <div class="title-line">
          <h3>{{ name }}</h3>
          <template v-if="device">
            <ElTag
              :type="
                device.onlineStatus === 'online'
                  ? 'success'
                  : device.onlineStatus === 'offline'
                    ? 'danger'
                    : 'info'
              "
            >
              {{
                uiText(
                  device.onlineStatus === 'online'
                    ? '在线'
                    : device.onlineStatus === 'offline'
                      ? '离线'
                      : '未激活'
                )
              }}
            </ElTag>
            <ElTag type="info">{{
              uiText(device.status === 'enabled' ? '已启用' : '已停用')
            }}</ElTag>
          </template>
        </div>
        <p class="code">{{ notice.code }}</p>
        <p
          ><ArtSvgIcon icon="ri:school-line" />{{
            device?.schoolName || notice.school || uiText('未关联学校')
          }}</p
        >
        <p v-if="device"
          ><ArtSvgIcon icon="ri:map-pin-line" />{{ device.location || uiText('未填写安装位置') }}</p
        >
        <p v-if="device?.tags?.length"
          ><ArtSvgIcon icon="ri:price-tag-3-line" />{{
            device.tags.map((t) => t.name).join('、')
          }}</p
        >
        <p v-if="failed"
          >{{ uiText('设备资料加载失败') }}
          <ElButton link type="primary" @click="refresh">{{ uiText('重试') }}</ElButton></p
        >
        <p v-else-if="!notice.deviceId">{{ uiText('设备档案未匹配') }}</p>
      </div>
      <ElButton
        v-if="device && router.hasRoute('DeviceMonitorDetail')"
        type="primary"
        plain
        @click="monitor"
      >
        <ArtSvgIcon icon="ri:dashboard-3-line" class="mr-1" />{{ uiText('设备监控') }}
      </ElButton>
    </div>
    <dl v-if="device">
      <div v-for="[label, value] in specs" :key="label">
        <dt>{{ uiText(label) }}</dt
        ><dd>{{ value || '—' }}</dd>
      </div>
    </dl>
  </section>
</template>
<script setup lang="ts">
  import { computed, ref, shallowRef, watch } from 'vue'
  import { useRouter } from 'vue-router'
  import { useUserStore } from '@/store/modules/user'
  import { uiText } from '@/locales/labels'
  import { formatDateTime } from '@/utils/date'
  import { apiServerRequest } from '@/api/auth'
  import { recordStore } from '@/api/admin-data'
  import DevicePhoto from '@/views/device/shared/DevicePhoto.vue'
  import { resolveImage, type Device, type DeviceModel } from '@/views/device/shared/device-store'
  import type { NoticeItem } from '../shared/store'

  const props = defineProps<{ notice: NoticeItem }>()
  const router = useRouter()
  const user = useUserStore()
  const device = shallowRef<Device>()
  const model = shallowRef<DeviceModel>()
  const image = ref('')
  const loading = ref(false)
  const failed = ref(false)
  const name = computed(() => device.value?.deviceName || props.notice.device || props.notice.code)
  const specs = computed(() => {
    const d = device.value,
      m = model.value
    if (!d) return []
    const screen = [m?.screenSize ? m.screenSize + ' ' + uiText('英寸') : '', m?.resolution]
      .filter(Boolean)
      .join(' · ')
    return [
      ['硬件序列号', d.serialNumber],
      ['客户端版本', d.clientVersion],
      ['最后心跳', d.lastHeartbeatAt ? formatDateTime(d.lastHeartbeatAt) : uiText('尚未上报')],
      ...(!user.info.schoolId
        ? [
            ['设备型号', m?.modelName || uiText('未分配型号')],
            ['型号编码', m?.modelCode || ''],
            ['屏幕', screen],
            ['处理器', m?.cpu || ''],
            ['内存', m?.memory || ''],
            ['存储', m?.storage || '']
          ]
        : []),
      ['系统版本', d.systemVersion || m?.operatingSystem || '']
    ]
  })
  function monitor() {
    const d = device.value
    if (d)
      void router.push({
        name: 'DeviceMonitorDetail',
        query: { deviceId: String(d.id), deviceName: d.deviceName, deviceCode: d.deviceCode }
      })
  }
  let models: Promise<DeviceModel[]> | undefined
  let request = 0
  async function refresh() {
    const current = ++request
    const { deviceId, code } = props.notice
    const { buttons, schoolId } = user.info
    failed.value = false
    loading.value = false
    if (!deviceId || !(buttons?.includes('*') || buttons?.includes('menu:device-list'))) return
    loading.value = !device.value
    try {
      const { data } = await apiServerRequest.get<Device>('/devices/' + deviceId, {
        timeout: 15000
      })
      if (current !== request) return
      if (data.deviceCode !== code) throw new Error('Device mismatch')
      device.value = data
      if (schoolId) {
        const result = await apiServerRequest.get<{ ids: number[]; image: string }[]>(
          '/admin-data/school-device-images'
        )
        if (current === request)
          image.value = resolveImage(result.data.find((r) => r.ids.includes(deviceId))?.image)
      } else {
        models ??= recordStore<DeviceModel[]>('deviceModels').load([], false)
        const rows = await models
        if (current !== request) return
        model.value = rows.find((row) => row.id === data.modelId)
        image.value = resolveImage(model.value?.image)
      }
    } catch {
      if (current === request) {
        models = undefined
        failed.value = true
      }
    } finally {
      if (current === request) loading.value = false
    }
  }
  watch(
    () => props.notice,
    (notice, previous) => {
      if (!previous || previous.deviceId !== notice.deviceId || previous.code !== notice.code) {
        device.value = undefined
        model.value = undefined
        image.value = ''
      }
      void refresh()
    },
    { immediate: true }
  )
</script>
<style scoped lang="scss">
  .report-device {
    padding: 18px;
    margin-top: 20px;
    overflow-wrap: anywhere;
    border: 1px solid var(--el-border-color-light);
    border-radius: 12px;
    container-type: inline-size;
  }

  .identity,
  .title-line,
  p {
    display: flex;
    gap: 8px;
    align-items: center;
  }

  .identity {
    flex-wrap: wrap;
    gap: 18px;
  }

  .photo {
    flex: none;
    width: 132px;
    height: 132px;
  }

  .identity-copy {
    flex: 1;
    min-width: 180px;
  }

  .title-line {
    flex-wrap: wrap;
  }

  h3 {
    font-size: 17px;
    font-weight: 600;
  }

  p {
    margin-top: 6px;
    font-size: 13px;
    color: var(--el-text-color-regular);
  }

  .code,
  dt {
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }

  dl {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 16px;
    padding-top: 16px;
    margin: 18px 0 0;
    border-top: 1px solid var(--el-border-color-lighter);
  }

  dd {
    margin: 5px 0 0;
    font-size: 14px;
  }

  @container (width < 660px) {
    dl {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .photo {
      width: 96px;
      height: 96px;
    }
  }

  @container (width < 370px) {
    dl {
      grid-template-columns: 1fr;
    }
  }
</style>
