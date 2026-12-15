<template>
  <div class="board-row">
    <DashboardPanel
      v-if="data.load"
      title="设备负载"
      :hint="interval === 'minutes' ? '每分钟平均使用率（%）' : '每小时平均使用率（%）'"
      to="DeviceMonitor"
    >
      <template #tools>
        <ElRadioGroup v-model="interval" size="small" aria-label="设备负载统计范围">
          <ElRadioButton value="minutes">近 1 小时</ElRadioButton>
          <ElRadioButton value="hours">近 24 小时</ElRadioButton>
        </ElRadioGroup>
      </template>
      <ArtLineChart
        v-if="hasSamples"
        :key="data.asOf + interval"
        :data="loadSeries"
        :x-axis-data="points.map((p) => p.time)"
        :show-legend="true"
        :show-axis-line="false"
        :smooth="false"
        :animated="false"
        show-last-label
        :colors="[setting.systemThemeColor, '#19c7ac']"
        symbol="circle"
        :symbol-size="4"
        height="var(--detail-chart-height)"
      />
      <ElEmpty v-else description="该时段暂无设备负载上报" :image-size="86" />
    </DashboardPanel>

    <DashboardPanel
      v-if="release"
      title="版本与更新"
      hint="按历次设备更新记录统计。"
      to="DeviceVersion"
    >
      <BreakdownRing
        :center="format(release.total)"
        label="更新记录"
        :items="[
          { name: '已安装', value: release.installed },
          { name: '待更新', value: release.pending },
          { name: '失败', value: release.failed },
          {
            name: '其他状态',
            value: release.total - release.installed - release.failed - release.pending
          }
        ]"
        :colors="['#19c7ac', '#ffaf20', '#fa716a', '#8c9bdd']"
      />
      <div class="metrics footer-metrics">
        <div
          ><small>版本</small><strong>{{ format(release.versions) }}</strong></div
        >
        <div
          ><small>发布任务</small><strong>{{ format(release.tasks) }}</strong></div
        >
        <div
          ><small>发布中</small><strong>{{ format(release.releasing) }}</strong></div
        >
      </div>
    </DashboardPanel>

    <DashboardPanel
      v-if="alerts"
      title="设备告警"
      :note="alerts.examples ? alerts.examples + ' 条示例未计入' : undefined"
      to="DeviceAlert"
    >
      <div class="metrics compact">
        <div
          ><small>待处理</small><strong>{{ format(alerts.pending) }}</strong></div
        >
        <div
          ><small>处理中</small><strong>{{ format(alerts.processing) }}</strong></div
        >
        <div
          ><small>已解决</small><strong>{{ format(alerts.resolved) }}</strong></div
        >
      </div>
      <div v-if="alerts.items.length" class="detail-list flex-fill">
        <div v-for="(item, i) in alerts.items" :key="i" class="detail-row">
          <ElTag :type="item.demo ? 'info' : severity(item.severity)" size="small">{{
            item.demo ? '示例' : statuses[item.status]
          }}</ElTag>
          <span class="clip flex-fill" :title="item.title">{{ item.title }}</span>
          <small>{{ item.time?.slice(0, 5) }}</small>
        </div>
      </div>
      <ElEmpty v-else description="暂无告警记录" :image-size="60" />
    </DashboardPanel>

    <DashboardPanel
      v-if="!data.devices && (data.types || data.tags || data.identities)"
      title="设备管理"
    >
      <DeviceCounts :data="data" />
    </DashboardPanel>
  </div>
</template>

<script setup lang="ts">
  import type { AlertSeverity, DashboardData } from '@/api/dashboard'
  import { useSettingStore } from '@/store/modules/setting'
  import { format } from '../metrics'
  import DashboardPanel from './DashboardPanel.vue'
  import DeviceCounts from './DeviceCounts.vue'
  import BreakdownRing from './BreakdownRing.vue'

  const props = defineProps<{ data: DashboardData }>()
  const setting = useSettingStore()
  const alerts = computed(() => props.data.alerts)
  const release = computed(() => props.data.releases)
  const statuses = { pending: '待处理', processing: '处理中', resolved: '已解决' }
  const severity = (level: AlertSeverity) =>
    level === 'critical' ? 'danger' : level === 'warning' ? 'warning' : 'info'
  const interval = ref<'minutes' | 'hours'>(
    props.data.load?.minutes.some((p) => p.cpu !== null || p.gpu !== null) ? 'minutes' : 'hours'
  )
  const points = computed(() => props.data.load?.[interval.value] ?? [])
  const hasSamples = computed(() => points.value.some((p) => p.cpu !== null || p.gpu !== null))
  const loadSeries = computed(() => [
    { name: 'CPU', data: points.value.map((p) => p.cpu) },
    { name: 'GPU', data: points.value.map((p) => p.gpu) }
  ])
</script>
