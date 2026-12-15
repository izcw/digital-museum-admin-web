<template>
  <div class="board-row">
    <DashboardPanel
      v-if="data.load"
      :title="uiText('设备负载')"
      :hint="
        uiText('图例显示最近有上报的时段内的平均使用率，缺测显示为 —。点击图例可切换曲线显示。')
      "
      to="DeviceMonitor"
    >
      <template #tools>
        <ElRadioGroup v-model="interval" size="small" :aria-label="uiText('设备负载统计范围')">
          <ElRadioButton value="minutes">{{ uiText('近 1 小时') }}</ElRadioButton>
          <ElRadioButton value="hours">{{ uiText('近 24 小时') }}</ElRadioButton>
        </ElRadioGroup>
      </template>
      <div v-if="latest" class="load-values">
        <span
          >{{ latest.time }}
          {{ interval === 'minutes' ? uiText('分钟均值') : uiText('小时均值') }}</span
        >
        <SeriesLegend
          v-model="hidden"
          :items="processors"
          :aria-label="uiText('显示或隐藏处理器使用率')"
        />
      </div>
      <ArtLineChart
        v-if="latest && visible.length"
        :key="data.asOf + interval + visible.map((s) => s.key).join('-')"
        :data="loadSeries"
        :x-axis-data="points.map((p) => p.time)"
        :show-axis-line="false"
        :smooth="false"
        :animated="false"
        show-last-label
        :colors="visible.map((s) => s.color)"
        symbol="circle"
        :symbol-size="4"
        height="var(--detail-chart-height)"
      />
      <ElEmpty
        v-else
        :description="latest ? uiText('请点选上方的 CPU 或 GPU') : uiText('该时段暂无设备负载上报')"
        :image-size="70"
      />
    </DashboardPanel>

    <DashboardPanel
      v-if="release"
      :title="uiText('版本与更新')"
      :hint="uiText('按历次设备更新记录统计。')"
      to="DeviceVersion"
    >
      <BreakdownRing
        :center="format(release.total)"
        :label="uiText('更新记录')"
        :items="[
          { name: uiText('已安装'), value: release.installed },
          { name: uiText('待更新'), value: release.pending },
          { name: uiText('失败'), value: release.failed },
          {
            name: uiText('其他状态'),
            value: release.total - release.installed - release.failed - release.pending
          }
        ]"
        :colors="['#19c7ac', '#ffaf20', '#fa716a', '#8c9bdd']"
      />
      <div class="metrics footer-metrics">
        <div
          ><small>{{ uiText('版本') }}</small
          ><strong>{{ format(release.versions) }}</strong></div
        >
        <div
          ><small>{{ uiText('发布任务') }}</small
          ><strong>{{ format(release.tasks) }}</strong></div
        >
        <div
          ><small>{{ uiText('发布中') }}</small
          ><strong>{{ format(release.releasing) }}</strong></div
        >
      </div>
    </DashboardPanel>

    <DashboardPanel
      v-if="alerts"
      :title="uiText('设备告警')"
      :note="alerts.examples ? uiText('{0} 条示例未计入', alerts.examples) : undefined"
      to="DeviceAlert"
    >
      <div class="metrics compact">
        <div
          ><small>{{ uiText('待处理') }}</small
          ><strong>{{ format(alerts.pending) }}</strong></div
        >
        <div
          ><small>{{ uiText('处理中') }}</small
          ><strong>{{ format(alerts.processing) }}</strong></div
        >
        <div
          ><small>{{ uiText('已解决') }}</small
          ><strong>{{ format(alerts.resolved) }}</strong></div
        >
      </div>
      <div v-if="alerts.items.length" class="detail-list flex-fill">
        <div v-for="(item, i) in alerts.items" :key="i" class="detail-row">
          <ElTag :type="item.demo ? 'info' : severity(item.severity)" size="small">{{
            item.demo ? uiText('示例') : statuses[item.status]
          }}</ElTag>
          <span class="clip flex-fill" :title="item.title">{{ item.title }}</span>
          <small>{{ item.time?.slice(0, 5) }}</small>
        </div>
      </div>
      <ElEmpty v-else :description="uiText('暂无告警记录')" :image-size="60" />
    </DashboardPanel>

    <DashboardPanel
      v-if="!data.devices && (data.types || data.tags || data.identities)"
      :title="uiText('设备管理')"
    >
      <DeviceCounts :data="data" />
    </DashboardPanel>
  </div>
</template>

<script setup lang="ts">
  import { uiText } from '@/locales/labels'
  import type { AlertSeverity, DashboardData } from '@/api/dashboard'
  import { useSettingStore } from '@/store/modules/setting'
  import { format, latestLoad, usagePercent } from '../metrics'
  import DashboardPanel from './DashboardPanel.vue'
  import DeviceCounts from './DeviceCounts.vue'
  import BreakdownRing from './BreakdownRing.vue'
  import SeriesLegend from './SeriesLegend.vue'

  const props = defineProps<{ data: DashboardData }>()
  const setting = useSettingStore()
  const alerts = computed(() => props.data.alerts)
  const release = computed(() => props.data.releases)
  const statuses = {
    pending: uiText('待处理'),
    processing: uiText('处理中'),
    resolved: uiText('已解决')
  }
  const severity = (level: AlertSeverity) =>
    level === 'critical' ? 'danger' : level === 'warning' ? 'warning' : 'info'
  const interval = ref<'minutes' | 'hours'>(
    latestLoad(props.data.load?.minutes ?? []) ? 'minutes' : 'hours'
  )
  const points = computed(() => props.data.load?.[interval.value] ?? [])
  const latest = computed(() => latestLoad(points.value))
  const hidden = ref<string[]>([])
  const processors = computed(
    () =>
      [
        {
          key: 'cpu',
          name: 'CPU',
          color: setting.systemThemeColor,
          value: usagePercent(latest.value?.cpu ?? null)
        },
        {
          key: 'gpu',
          name: 'GPU',
          color: '#19c7ac',
          value: usagePercent(latest.value?.gpu ?? null)
        }
      ] as const
  )
  const visible = computed(() => processors.value.filter((s) => !hidden.value.includes(s.key)))
  const loadSeries = computed(() =>
    visible.value.map(({ name, key }) => ({
      name,
      data: points.value.map((p) => p[key])
    }))
  )
  watch(interval, () => {
    hidden.value = []
  })
</script>
