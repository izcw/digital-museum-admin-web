<template>
  <div
    class="monitor-page art-full-height"
    :class="{ 'monitor-detail-page page-content': isDetailPage }"
    :aria-label="isDetailPage ? uiText('设备监控详情') : uiText('设备监控')"
  >
    <template v-if="!isDetailPage">
      <ArtSearchBar
        :model-value="draft"
        :items="[
          { key: 'keyword', label: uiText('关键词') },
          { key: 'school', label: uiText('所属学校'), hidden: schoolScoped },
          { key: 'tag', label: uiText('设备标签'), hidden: schoolScoped }
        ]"
        @search="applySearch"
        @reset="resetSearch"
      >
        <template #keyword>
          <ElInput
            v-model="draft.keyword"
            clearable
            :placeholder="uiText('搜索设备名称、编号或 IP')"
            :aria-label="uiText('搜索设备')"
          />
        </template>
        <template #school>
          <ElSelect
            v-model="draft.school"
            clearable
            :placeholder="uiText('全部学校')"
            :aria-label="uiText('学校筛选')"
          >
            <ElOption v-for="school in schools" :key="school" :label="school" :value="school" />
          </ElSelect>
        </template>
        <template #tag>
          <ElSelect
            v-model="draft.tag"
            clearable
            :placeholder="uiText('全部标签')"
            :aria-label="uiText('标签筛选')"
          >
            <ElOption v-for="tag in tags" :key="tag" :label="tag" :value="tag" />
          </ElSelect>
        </template>
      </ArtSearchBar>
      <ElCard class="art-table-card art-list-card">
        <ArtListTable
          :data="pagedDevices"
          :page="page"
          row-key="id"
          :empty-text="uiText('没有符合条件的设备，请调整筛选条件')"
          @refresh="refresh"
        >
          <template #left>
            <ElTag
              type="info"
              effect="plain"
              :title="
                schoolScoped
                  ? uiText('查看本校设备，点击详情查看运行指标。')
                  : uiText('按学校和标签查看设备，点击详情查看运行指标。')
              "
            >
              {{ uiText('设备遥测') }}
            </ElTag>
            <span class="preview-note"
              ><ArtSvgIcon icon="ri:information-line" />{{
                schoolScoped
                  ? uiText('每 15 秒刷新 ·')
                  : uiText('WebSocket 实时更新 · 客户端每 20 秒上报 ·')
              }}
              {{ refreshError || uiText('显示最近一次设备上报') }}</span
            >
            <span class="muted">{{ refreshedAt || uiText('正在加载') }}</span>
          </template>
          <template #before>
            <ArtListSummary
              :aria-label="uiText('设备状态概览')"
              :items="cards"
              :active="activeState"
              @select="selectState"
            />
            <ElTabs
              v-model="activeState"
              class="art-list-tabs"
              :aria-label="uiText('运行状态')"
              @tab-change="page = 1"
            >
              <ElTabPane
                v-for="card in cards"
                :key="card.key"
                :name="card.key"
                :label="`${card.label} (${card.value})`"
              />
            </ElTabs>
          </template>
          <ElTableColumn :label="uiText('设备 / 所属学校')" min-width="245"
            ><template #default="{ row }"
              ><div class="device-cell"
                ><span class="device-icon"><ArtSvgIcon icon="ri:computer-line" /></span
                ><div
                  ><strong>{{ row.name }}</strong
                  ><p>{{ row.school }}</p
                  ><span class="device-code">{{ row.code }}</span></div
                ></div
              ></template
            ></ElTableColumn
          >
          <ElTableColumn :label="uiText('健康评分')" width="122"
            ><template #default="{ row }"
              ><ElTag :type="getHealth(row).type"
                >{{ getHealth(row).score ?? '—' }} · {{ uiText(getHealth(row).label) }}</ElTag
              ></template
            ></ElTableColumn
          >
          <ElTableColumn :label="uiText('连接状态')" width="105"
            ><template #default="{ row }"
              ><span class="connection" :class="row.state"
                ><i />{{ stateLabels[row.state as DeviceState] }}</span
              ></template
            ></ElTableColumn
          >
          <ElTableColumn label="CPU" min-width="100"
            ><template #default="{ row }"
              ><MetricBar :value="row.cpu" :available="row.state === 'online'" /></template
          ></ElTableColumn>
          <ElTableColumn label="GPU" min-width="100"
            ><template #default="{ row }"
              ><MetricBar :value="row.gpu" :available="row.state === 'online'" /></template
          ></ElTableColumn>
          <ElTableColumn :label="uiText('内存')" min-width="100"
            ><template #default="{ row }"
              ><MetricBar :value="row.memory" :available="row.state === 'online'" /></template
          ></ElTableColumn>
          <ElTableColumn :label="uiText('磁盘')" min-width="100"
            ><template #default="{ row }"
              ><MetricBar :value="row.disk" :available="row.state === 'online'" /></template
          ></ElTableColumn>
          <ElTableColumn :label="uiText('运行情况')" min-width="145"
            ><template #default="{ row }"
              ><ElTag
                :type="row.state !== 'online' ? 'info' : row.issue ? 'warning' : 'success'"
                effect="light"
                >{{
                  row.state === 'offline'
                    ? uiText('连接中断')
                    : row.state === 'unknown'
                      ? uiText('等待首次心跳')
                      : row.issue || uiText('运行正常')
                }}</ElTag
              ></template
            ></ElTableColumn
          >
          <ElTableColumn :label="uiText('最后心跳')" :width="TABLE_TIME_WIDTH"
            ><template #default="{ row }"
              ><span>{{ row.heartbeat }}</span
              ><p class="muted">{{ row.freshness }}</p></template
            ></ElTableColumn
          >
          <ElTableColumn
            :label="uiText('操作')"
            :width="actionColumnWidth(1)"
            column-key="operation"
            fixed="right"
          >
            <template #default="{ row }">
              <ArtButtonTable type="view" @click="openDetails(row)" />
            </template>
          </ElTableColumn>
          <template #after>
            <p class="muted monitor-note">{{ uiText('离线设备的当前指标暂不可用') }}</p>
          </template>
          <template #pagination>
            <ArtPagination
              v-if="filteredDevices.length"
              v-model:current="page"
              v-model:size="pageSize"
              :total="filteredDevices.length"
            />
          </template>
        </ArtListTable>
      </ElCard>
    </template>
    <template v-else>
      <header class="page-heading"
        ><div
          ><p>{{ uiText('查看一体机运行健康、教学服务与硬件状态。') }}</p></div
        ><ElButton @click="router.push({ name: 'DeviceMonitor' })"
          ><ArtSvgIcon icon="ri:arrow-left-line" />{{ uiText('返回设备监控') }}</ElButton
        ></header
      >
      <div v-if="currentDevice" class="monitor-detail-content">
        <div class="detail-heading"
          ><span class="detail-icon"><ArtSvgIcon icon="ri:computer-line" /></span
          ><div
            ><h2>{{ currentDevice.name }}</h2
            ><p class="muted">{{ currentDevice.code }}</p></div
          ><ElTag type="info" effect="plain">{{
            currentDevice.realDevice ? uiText('设备遥测') : uiText('演示数据')
          }}</ElTag></div
        >
        <div class="freshness-bar"
          ><span>{{ uiText('采集时间：{0}', currentDevice.collectedAt) }}</span
          ><span>{{ uiText('数据新鲜度：{0}', currentDevice.freshness) }}</span
          ><ElTag size="small" :type="currentDevice.state === 'online' ? 'success' : 'info'">{{
            currentDevice.state === 'online' ? uiText('实时数据') : uiText('历史 / 待上报')
          }}</ElTag></div
        >
        <ElAlert
          v-if="currentDevice.state !== 'online'"
          :title="
            currentDevice.state === 'offline'
              ? uiText('设备已离线，以下为最后一次上报的信息')
              : uiText('设备尚未上报，等待首次连接')
          "
          type="info"
          :closable="false"
          show-icon
          class="detail-alert"
        />
        <MuseumMonitorDetails @refresh="refresh" :device="currentDevice">
          <template #default="{ navigate }">
            <ElRow :gutter="10" class="detail-card-grid">
              <ElCol :span="24"><MonitorAlertOverview @navigate="navigate" /></ElCol>
              <ElCol v-if="currentDevice.realDevice" :span="24"><HeartbeatStatus /></ElCol>
              <ElCol :span="24">
                <DeviceHealth>
                  <template #machine><MachineStatus @navigate="navigate" /></template>
                </DeviceHealth>
              </ElCol>
              <ElCol :xs="24" :sm="24" :md="12" :lg="12" :xl="12">
                <BasicInfoCard />
              </ElCol>
              <ElCol :xs="24" :sm="24" :md="12" :lg="12" :xl="12">
                <ConnectionRecordCard />
              </ElCol>
            </ElRow>
          </template>
          <template v-if="currentDevice.realDevice" #hardware>
            <ElRow :gutter="10" class="detail-card-grid">
              <ElCol :span="24"><LiveTelemetry @refresh="refresh" mode="resources" /></ElCol>
              <ElCol :span="24"><LiveTelemetry mode="trend" /></ElCol>
              <ElCol v-if="!schoolScoped" :span="24"
                ><DeviceDiagnosticLogs :device-id="currentDevice.id"
              /></ElCol>
            </ElRow>
          </template>
        </MuseumMonitorDetails>
      </div>
      <ElEmpty
        v-else
        :description="
          schoolScoped
            ? uiText('设备不存在或无权查看，请返回设备监控重新选择')
            : uiText('设备参数无效或示例设备不存在，请返回设备监控重新选择')
        "
      />
    </template>
  </div>
</template>

<script setup lang="ts">
  import ArtPagination from '@/components/core/tables/art-pagination/index.vue'
  import { useListPagination } from '@/hooks/core/useListPagination'
  import { TABLE_TIME_WIDTH, actionColumnWidth } from '@/utils/table/columnLayout'
  import { formatDateTime } from '@/utils/date'
  import { uiText } from '@/locales/labels'
  import { computed, defineComponent, h, reactive, ref, watch, onMounted, onUnmounted } from 'vue'
  import { storeToRefs } from 'pinia'
  import { useRoute, useRouter } from 'vue-router'
  import {
    useDeviceMonitorStore,
    type DeviceState,
    type MonitorDevice
  } from '@/store/modules/device-monitor'
  import DeviceHealth from './components/device-health.vue'
  import MachineStatus from './components/machine-status.vue'
  import MonitorAlertOverview from './components/monitor-alert-overview.vue'
  import HeartbeatStatus from './components/heartbeat-status.vue'
  import BasicInfoCard from './components/basic-info-card.vue'
  import ConnectionRecordCard from './components/connection-record-card.vue'
  import { getHealth } from './health-score'
  import { devices, loadDevice, loadDevices, type Device } from '../shared/device-store'
  import { subscribeDeviceRealtime } from '../shared/device-realtime'
  import { useUserStore } from '@/store/modules/user'
  import LiveTelemetry from './components/live-telemetry.vue'
  import DeviceDiagnosticLogs from './components/device-diagnostic-logs.vue'
  import { metricValue, usedPercent } from './telemetry-data'
  import { ElProgress } from 'element-plus'
  import MuseumMonitorDetails from './components/museum-monitor-details.vue'

  defineOptions({ name: 'DeviceMonitor' })
  const schoolScoped = Boolean(useUserStore().info.schoolId)
  type StateFilter = 'all' | DeviceState | 'attention'
  const stateLabels: Record<DeviceState, string> = {
    online: uiText('在线'),
    offline: uiText('离线'),
    unknown: uiText('未激活')
  }
  const MetricBar = defineComponent({
    props: {
      value: { type: Number, default: null },
      available: Boolean,
      showValue: { type: Boolean, default: true }
    },
    setup: (props) => () =>
      props.available && props.value !== null
        ? h('div', { class: 'metric' }, [
            props.showValue ? h('span', `${props.value}%`) : null,
            h(ElProgress, {
              percentage: props.value,
              showText: false,
              strokeWidth: 5,
              color:
                props.value >= 90
                  ? 'var(--el-color-danger)'
                  : props.value >= 80
                    ? 'var(--el-color-warning)'
                    : 'var(--el-color-primary)'
            })
          ])
        : h('span', { class: 'muted' }, '—')
  })
  const cardDefinitions: {
    key: StateFilter
    label: string
    hint: string
    icon: string
    tone: string
  }[] = [
    {
      key: 'all',
      label: uiText('全部设备'),
      hint: uiText('已登记设备'),
      icon: 'ri:device-line',
      tone: 'primary'
    },
    {
      key: 'online',
      label: uiText('在线设备'),
      hint: uiText('心跳连接正常'),
      icon: 'ri:wifi-line',
      tone: 'success'
    },
    {
      key: 'offline',
      label: uiText('离线设备'),
      hint: uiText('超过 60 秒无上报'),
      icon: 'ri:wifi-off-line',
      tone: 'neutral'
    },
    {
      key: 'attention',
      label: uiText('资源异常'),
      hint: uiText('需要关注运行指标'),
      icon: 'ri:alert-line',
      tone: 'warning'
    },
    {
      key: 'unknown',
      label: uiText('未激活'),
      hint: uiText('等待首次连接'),
      icon: 'ri:time-line',
      tone: 'neutral'
    }
  ]
  function toMonitor(device: Device): MonitorDevice {
    const snapshot = device.telemetry
    const oneDecimal = (value: number | null) =>
      value === null ? null : Math.round(value * 10) / 10
    const cpu = oneDecimal(metricValue(snapshot, 'cpuPercent'))
    const gpu = oneDecimal(metricValue(snapshot, 'gpuPercent'))
    const memory = usedPercent(snapshot, 'memory'),
      disk = usedPercent(snapshot, 'disk')
    const state = device.onlineStatus
    return {
      id: device.id,
      realDevice: true,
      telemetry: snapshot,
      name: device.deviceName,
      code: device.deviceCode,
      school: device.schoolName || uiText('未分配学校'),
      tags: device.tags?.map((tag) => tag.name) ?? [],
      state,
      cpu,
      gpu,
      memory,
      disk,
      gpuModel: snapshot?.report.info.gpuModel || '—',
      heartbeat: snapshot ? formatDateTime(snapshot.receivedAt) : '—',
      ip: device.ipAddress || '—',
      version: device.clientVersion,
      uptime:
        metricValue(snapshot, 'systemUptimeSeconds') === null
          ? '—'
          : uiText('{0} 小时', (metricValue(snapshot, 'systemUptimeSeconds')! / 3600).toFixed(1)),
      location: device.location,
      issue:
        snapshot?.report.application.renderer === 'crashed'
          ? uiText('应用崩溃')
          : snapshot?.report.application.renderer === 'unresponsive'
            ? uiText('应用无响应')
            : Math.max(cpu ?? 0, gpu ?? 0, memory ?? 0, disk ?? 0) >= 90
              ? uiText('资源占用偏高')
              : '',
      powerState: snapshot?.report.components?.power === 'on' ? uiText('已开机') : uiText('未知'),
      offlineReason: state === 'offline' ? uiText('连接中断，无法判断是否关机') : '—',
      collectedAt: snapshot ? new Date(snapshot.report.sampledAt).toLocaleString() : '—',
      freshness: !snapshot
        ? uiText('暂无数据')
        : device.freshness === 'stale'
          ? uiText('历史数据（超过 60 秒未上报）')
          : device.freshness === 'delayed'
            ? uiText('上报延迟（超过 40 秒）')
            : device.freshness === 'fresh'
              ? uiText('正常')
              : uiText('状态未知')
    }
  }
  const monitorDevices = computed(() => devices.value.map(toMonitor))
  const cards = computed(() =>
    cardDefinitions.map((card) => ({
      ...card,
      unit: uiText('台'),
      value: monitorDevices.value.filter(
        (device) =>
          card.key === 'all' ||
          (card.key === 'attention'
            ? device.state === 'online' && !!device.issue
            : device.state === card.key)
      ).length
    }))
  )
  const schools = computed(() => [...new Set(monitorDevices.value.map((device) => device.school))])
  const tags = computed(() => [...new Set(monitorDevices.value.flatMap((device) => device.tags))])
  const refreshedAt = ref(''),
    refreshError = ref('')
  const route = useRoute()
  const router = useRouter()
  const isDetailPage = computed(() => route.name === 'DeviceMonitorDetail')
  let loading = false
  async function refresh() {
    if (loading || document.hidden) return
    loading = true
    try {
      await loadDevices()
      refreshedAt.value = new Date().toLocaleTimeString()
      refreshError.value = ''
    } catch {
      refreshError.value = uiText('刷新失败，数据可能已过期')
    } finally {
      loading = false
    }
  }
  onMounted(() => {
    void refresh()
  })
  const unsubscribeRealtime = subscribeDeviceRealtime((event) => {
    if (event.type === 'realtime.ready') void refresh()
    else if (event.type === 'realtime.disconnected')
      refreshError.value = uiText('实时连接已断开，正在自动重连')
    else queueRealtimeDevice(event.deviceId)
  }, schoolScoped)
  const pendingRealtimeIds = new Set<number>()
  let realtimeFlushTimer: ReturnType<typeof setTimeout> | undefined
  function queueRealtimeDevice(id: number) {
    if (isDetailPage.value && Number(route.query.deviceId) !== id) return
    pendingRealtimeIds.add(id)
    clearTimeout(realtimeFlushTimer)
    realtimeFlushTimer = setTimeout(() => void flushRealtimeDevices(), 150)
  }
  async function flushRealtimeDevices() {
    const ids = [...pendingRealtimeIds]
    pendingRealtimeIds.clear()
    if (!ids.length) return
    try {
      if (ids.length > 4) await loadDevices()
      else {
        const results = await Promise.allSettled(ids.map((id) => loadDevice(id)))
        if (results.some((result) => result.status === 'rejected')) await loadDevices()
      }
      refreshedAt.value = new Date().toLocaleTimeString()
      refreshError.value = ''
    } catch {
      refreshError.value = uiText('实时更新失败，保留上次数据')
    }
  }
  onUnmounted(() => {
    clearTimeout(realtimeFlushTimer)
    unsubscribeRealtime()
  })
  const draft = reactive({ keyword: '', school: '', tag: '' })
  const applied = reactive({ ...draft })
  const activeState = ref<StateFilter>('all')
  const monitorStore = useDeviceMonitorStore()
  const { currentDevice } = storeToRefs(monitorStore)
  watch(
    () => [
      route.path,
      route.query.deviceId,
      route.query.deviceName,
      route.query.deviceCode,
      devices.value
    ],
    () => {
      if (route.name !== 'DeviceMonitorDetail' && route.name !== 'DeviceMonitor') return
      const id = Number(route.query.deviceId)
      if (!Number.isSafeInteger(id) || id <= 0) {
        monitorStore.setCurrentDevice()
        return
      }
      if (route.name === 'DeviceMonitor') {
        void router.replace({ name: 'DeviceMonitorDetail', query: route.query })
        return
      }
      const device = devices.value.find((item) => item.id === id)
      if (device) {
        monitorStore.setCurrentDevice(toMonitor(device))
        return
      }
      if (schoolScoped) {
        monitorStore.setCurrentDevice()
        return
      }
      monitorStore.setCurrentDevice({
        id,
        realDevice: true,
        name:
          typeof route.query.deviceName === 'string'
            ? route.query.deviceName
            : uiText('设备 {0}', id),
        code: typeof route.query.deviceCode === 'string' ? route.query.deviceCode : '—',
        school: '—',
        tags: [],
        state: 'unknown',
        cpu: null,
        gpu: null,
        memory: null,
        disk: null,
        gpuModel: '—',
        heartbeat: '—',
        ip: '—',
        version: '—',
        uptime: '—',
        location: '—',
        issue: '',
        powerState: uiText('待上报'),
        offlineReason: uiText('待设备上报'),
        collectedAt: '—',
        freshness: uiText('暂无数据')
      })
    },
    { immediate: true }
  )
  const filteredDevices = computed(() =>
    monitorDevices.value.filter(
      (device) =>
        (activeState.value === 'all' ||
          (activeState.value === 'attention'
            ? device.state === 'online' && !!device.issue
            : device.state === activeState.value)) &&
        (!applied.school || device.school === applied.school) &&
        (!applied.tag || device.tags.includes(applied.tag)) &&
        `${device.name} ${device.code} ${device.ip}`
          .toLowerCase()
          .includes(applied.keyword.toLowerCase())
    )
  )
  const { page, pageSize, pagedRows: pagedDevices } = useListPagination(filteredDevices)
  function applySearch() {
    Object.assign(applied, draft, { keyword: draft.keyword.trim() })
    page.value = 1
  }
  function resetSearch() {
    Object.assign(draft, { keyword: '', school: '', tag: '' })
    activeState.value = 'all'
    applySearch()
  }
  function selectState(state: StateFilter) {
    activeState.value = state
    page.value = 1
  }
  function openDetails(device: MonitorDevice) {
    void router.push({
      name: 'DeviceMonitorDetail',
      query: { deviceId: String(device.id), source: 'registered' }
    })
  }
  onUnmounted(() => monitorStore.clear())
</script>

<style scoped lang="scss">
  .monitor-detail-page {
    gap: 20px;
    height: var(--art-full-height);
    min-height: 0;
    overflow: hidden auto !important;
    // Override the layout's higher-specificity .page-content overflow: hidden rule.
    scrollbar-gutter: stable;

    > * {
      flex-shrink: 0;
    }
  }

  .monitor-detail-content {
    background: var(--el-bg-color);
    border-radius: 12px;
  }

  .detail-card-grid {
    row-gap: 10px;
    align-items: start;
    margin-bottom: 10px;
  }

  .page-heading,
  .detail-heading {
    display: flex;
    gap: 16px;
    align-items: center;
    justify-content: space-between;
  }

  h2 {
    font-size: 16px;
    font-weight: 600;
  }

  p {
    margin-top: 6px;
  }

  .page-heading p,
  .muted,
  .preview-note {
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }

  .preview-note {
    display: flex;
    gap: 6px;
    align-items: center;
  }

  .device-icon,
  .detail-icon {
    display: grid;
    flex-shrink: 0;
    place-items: center;
    width: 44px;
    height: 44px;
    font-size: 23px;
    color: var(--el-text-color-secondary);
    background: var(--el-fill-color-light);
    border-radius: 12px;
  }

  .device-cell {
    display: flex;
    gap: 12px;
    align-items: center;
    padding: 9px 0;
  }

  .device-cell strong {
    font-weight: 500;
    color: var(--el-text-color-primary);
  }

  .device-cell p,
  .device-code {
    margin: 0;
    font-size: 12px;
    line-height: 20px;
    color: var(--el-text-color-secondary);
  }

  .device-code {
    font-family: ui-monospace, monospace;
  }

  .connection {
    display: inline-flex;
    gap: 7px;
    align-items: center;
    font-size: 12px;
    white-space: nowrap;
  }

  .connection i {
    width: 6px;
    height: 6px;
    background: var(--el-text-color-placeholder);
    border-radius: 50%;
  }

  .connection.online {
    color: var(--el-color-success);
  }

  .connection.online i {
    background: var(--el-color-success);
  }

  :deep(.metric) {
    max-width: 92px;
    font-variant-numeric: tabular-nums;
  }

  :deep(.metric > span) {
    display: block;
    margin-bottom: 8px;
    font-size: 12px;
  }

  .monitor-note {
    margin-top: 10px;
  }

  .detail-heading {
    justify-content: flex-start;
    margin-bottom: 24px;
  }

  .detail-heading > .el-tag {
    margin-left: auto;
  }

  .detail-icon {
    width: 52px;
    height: 52px;
    color: var(--el-color-primary);
    background: var(--el-color-primary-light-9);
  }

  .detail-alert {
    margin-bottom: 20px;
  }

  .freshness-bar {
    display: flex;
    flex-wrap: wrap;
    gap: 16px;
    align-items: center;
    padding: 10px 14px;
    margin: -10px 0 20px;
    font-size: 12px;
    color: var(--el-text-color-secondary);
    background: var(--el-fill-color-light);
    border-radius: 8px;
  }

  .freshness-bar .el-tag {
    margin-left: auto;
  }

  .detail-section {
    margin-bottom: 10px;
    border-radius: 10px;
  }

  .detail-section h3 {
    margin: 0 0 16px;
    font-size: 16px;
  }

  .detail-subtitle {
    margin: -8px 0 18px;
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }

  .detail-info-cell {
    height: 100%;
    padding: 16px;
    overflow-wrap: anywhere;
    background: var(--el-fill-color-light);
    border: 1px solid var(--el-border-color-extra-light);
    border-radius: 8px;
  }

  .detail-info-cell > span {
    display: block;
    margin-bottom: 8px;
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }

  .detail-info-cell strong {
    font-size: 13px;
    font-weight: 600;
  }

  .detail-section :deep(.el-card__body) {
    padding: 20px;
  }

  h3 {
    margin-bottom: 16px;
    font-size: 14px;
    font-weight: 600;
  }

  h3 small {
    margin-left: 8px;
    font-size: 11px;
    font-weight: 400;
    color: var(--el-text-color-secondary);
  }

  .tag-list {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .resource-grid {
    row-gap: 10px;
  }

  .resource-card {
    padding: 16px;
    background: var(--el-fill-color-light);
    border: 1px solid var(--el-border-color-extra-light);
    border-radius: 8px;
  }

  .resource-card strong {
    display: block;
    margin: 12px 0;
    font-size: 24px;
    font-weight: 500;
  }

  .resource-card :deep(.metric) {
    max-width: none;
  }

  .availability {
    display: grid;
    grid-template-columns: repeat(24, 1fr);
    gap: 4px;
  }

  .availability span {
    height: 28px;
    background: var(--el-color-success-light-5);
    border-radius: 3px;
  }

  .availability .gap,
  .history-legend .gap {
    background: var(--el-fill-color-darker);
  }

  .history-scale {
    display: flex;
    justify-content: space-between;
    margin-top: 8px;
    font-size: 11px;
    color: var(--el-text-color-secondary);
  }

  .history-legend {
    display: flex;
    gap: 7px;
    align-items: center;
    justify-content: flex-end;
    font-size: 11px;
    color: var(--el-text-color-secondary);
  }

  .history-legend i {
    width: 8px;
    height: 8px;
    margin-left: 8px;
    background: var(--el-color-success-light-5);
    border-radius: 2px;
  }

  .empty-history {
    padding: 28px;
    color: var(--el-text-color-secondary);
    text-align: center;
    background: var(--el-fill-color-light);
    border-radius: 8px;
  }

  @media (width <= 640px) {
    .page-heading {
      flex-direction: column;
      align-items: flex-start;
    }

    .detail-heading {
      flex-wrap: wrap;
    }

    .resource-card {
      padding: 10px;
    }
  }
</style>
