<template>
  <section>
    <ElAlert v-if="historyError" :title="historyError" type="warning" :closable="false" />
    <ElCard
      v-if="props.mode === 'all' || props.mode === 'trend'"
      shadow="never"
      class="telemetry-card"
    >
      <template #header>{{ uiText('最近 30 分钟 CPU / GPU 趋势 · 分钟平均 / 峰值') }}</template>
      <ArtLineChart
        v-if="telemetryHistory.length"
        :data="series"
        :x-axis-data="times"
        :loading="historyLoading"
        :show-legend="true"
        height="240px"
      />
      <ElEmpty v-else :description="uiText('暂无趋势数据')" :image-size="64" />
      <p>{{ uiText('未采集的分钟显示为空；离线时保留最后一次数据。温度和外设等待后续接入。') }}</p>
    </ElCard>
    <ElCard
      v-if="props.mode === 'all' || props.mode === 'resources'"
      shadow="never"
      class="telemetry-card"
    >
      <template #header
        >{{ uiText('资源指标 ·') }}
        {{ currentDevice?.telemetry ? uiText('最后一次采集') : uiText('等待首次上报') }}</template
      >
      <ArtListTable @refresh="emit('refresh')" :data="rows" :empty-text="uiText('暂无遥测数据')">
        <ElTableColumn prop="label" :label="uiText('指标')" />
        <ElTableColumn prop="value" :label="uiText('数值')" />
        <ElTableColumn prop="status" :label="uiText('采集状态')" />
        <ElTableColumn prop="time" :label="uiText('采集时间')" :width="TABLE_TIME_WIDTH" />
      </ArtListTable>
    </ElCard>
  </section>
</template>
<script setup lang="ts">
  import { TABLE_TIME_WIDTH } from '@/utils/table/columnLayout'
  import { formatDateTime } from '@/utils/date'
  import { uiText } from '@/locales/labels'
  import { computed } from 'vue'
  import { storeToRefs } from 'pinia'
  import ArtLineChart from '@/components/core/charts/art-line-chart/index.vue'
  import { useDeviceMonitorStore } from '@/store/modules/device-monitor'
  import { metricValue, minuteTimeline } from '../telemetry-data'
  const emit = defineEmits<{ refresh: [] }>()
  const props = withDefaults(
    defineProps<{
      mode?: 'all' | 'status' | 'resources' | 'trend'
    }>(),
    { mode: 'all' }
  )
  const monitorStore = useDeviceMonitorStore()
  const { currentDevice, telemetryHistory, historyError, historyLoading } =
    storeToRefs(monitorStore)
  const labels: Record<string, string> = {
    cpuPercent: uiText('整机 CPU 使用率'),
    gpuPercent: uiText('整机 GPU 使用率'),
    memoryTotalBytes: uiText('内存总量'),
    memoryAvailableBytes: uiText('内存可用量'),
    diskTotalBytes: uiText('系统盘总容量'),
    diskAvailableBytes: uiText('系统盘剩余'),
    appDiskTotalBytes: uiText('应用数据盘总容量'),
    appDiskAvailableBytes: uiText('应用数据盘剩余'),
    systemUptimeSeconds: uiText('系统运行时长'),
    appUptimeSeconds: uiText('应用运行时长'),
    requestLatencyMs: uiText('上次请求耗时'),
    failureCount: uiText('此前连续失败次数')
  }
  const rows = computed(() =>
    Object.entries(currentDevice.value?.telemetry?.report.metrics ?? {}).map(([key, metric]) => {
      const value = metricValue(currentDevice.value?.telemetry, key)
      return {
        label: labels[key] ?? key,
        value:
          value === null
            ? '—'
            : key.endsWith('Bytes')
              ? `${(value / 1024 ** 3).toFixed(1)} GiB`
              : `${value.toFixed(1)}${key.endsWith('Percent') ? '%' : key.endsWith('Seconds') ? ' 秒' : key.endsWith('Ms') ? ' ms' : ''}`,
        status:
          metric.status === 'ok'
            ? value === null
              ? uiText('过期')
              : uiText('有效')
            : metric.status === 'error'
              ? uiText('采集失败')
              : uiText('不支持'),
        time: formatDateTime(metric.sampledAt)
      }
    })
  )
  const timeline = computed(() => minuteTimeline(telemetryHistory.value))
  const times = computed(() =>
    timeline.value.map((row) =>
      new Date(row.minute).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    )
  )
  const series = computed(() => [
    {
      name: uiText('平均 CPU %'),
      data: timeline.value.map((row) => {
        const value = row.metrics.cpuPercent?.average
        return value === undefined ? null : Math.round(value * 10) / 10
      })
    },
    {
      name: uiText('峰值 CPU %'),
      data: timeline.value.map((row) => {
        const value = row.metrics.cpuPercent?.max
        return value === undefined ? null : Math.round(value * 10) / 10
      })
    },
    {
      name: uiText('平均 GPU %'),
      data: timeline.value.map((row) => {
        const value = row.metrics.gpuPercent?.average
        return value === undefined ? null : Math.round(value * 10) / 10
      })
    },
    {
      name: uiText('峰值 GPU %'),
      data: timeline.value.map((row) => {
        const value = row.metrics.gpuPercent?.max
        return value === undefined ? null : Math.round(value * 10) / 10
      })
    }
  ])
</script>
<style scoped>
  .telemetry-card {
    height: 100%;
    border-radius: 10px;
  }

  p {
    margin-top: 12px;
    color: var(--el-text-color-secondary);
  }
</style>
