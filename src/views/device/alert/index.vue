<template>
  <div class="alert-page page-content">
    <header class="page-heading">
      <div
        ><div class="title-line"
          ><h1>{{ uiText('告警与故障') }}</h1
          ><ElTag v-if="!schoolScoped" type="info" effect="plain">{{
            uiText('演示数据')
          }}</ElTag></div
        ><p>{{ uiText('集中处理一体机屏幕、客户端、网络、3D 打印机和奖励出货机异常。') }}</p></div
      >
      <div class="header-actions"
        ><ElTag v-if="!schoolScoped" type="info" effect="plain"
          ><ArtSvgIcon icon="ri:time-line" />{{ uiText('示例快照 · 09-09 10:30') }}</ElTag
        ><ElButton @click="refresh"
          ><ArtSvgIcon icon="ri:refresh-line" />{{ uiText('刷新') }}</ElButton
        ></div
      >
    </header>

    <ElRow :gutter="10" class="summary-row">
      <ElCol v-for="item in summary" :key="item.label" :xs="12" :sm="12" :md="6" :lg="6" :xl="6">
        <ArtStatsCard
          :title="String(item.value)"
          :description="item.label"
          :icon="item.icon"
          :icon-style="item.style"
          :show-arrow="false"
        />
      </ElCol>
    </ElRow>

    <ElAlert
      v-if="!schoolScoped"
      :title="
        uiText(
          '紧急故障：文化长廊终端已离线 25 分钟。打印机本地门禁、温控及急停保护仍由设备端独立执行。'
        )
      "
      type="error"
      :closable="false"
      show-icon
      class="urgent-alert"
    />

    <ElRow v-if="!schoolScoped" :gutter="10" class="charts-row">
      <ElCol :xs="24" :sm="24" :md="16" :lg="16" :xl="16"
        ><ElCard shadow="never" class="chart-card"
          ><div class="card-heading"
            ><div
              ><h2>{{ uiText('近 24 小时告警趋势') }}</h2
              ><p>{{ uiText('按小时统计新产生的告警数量。') }}</p></div
            ><ElTag type="info">{{ uiText('示例') }}</ElTag></div
          ><ArtLineChart
            :data="trendSeries"
            :x-axis-data="trendTimes"
            :show-legend="true"
            :smooth="false"
            height="280px" /></ElCard
      ></ElCol>
      <ElCol :xs="24" :sm="24" :md="8" :lg="8" :xl="8"
        ><ElCard shadow="never" class="chart-card"
          ><div class="card-heading"
            ><div
              ><h2>{{ uiText('告警来源分布') }}</h2
              ><p>{{ uiText('当前筛选范围内的告警类型。') }}</p></div
            ></div
          ><ArtRingChart
            :data="sourceDistribution"
            :show-legend="true"
            legend-position="bottom"
            center-text="8 条"
            height="280px" /></ElCard
      ></ElCol>
    </ElRow>

    <ElCard shadow="never" class="list-card">
      <div class="card-heading"
        ><div
          ><h2>{{ uiText('告警记录') }}</h2
          ><p>{{ uiText('离线、硬件安全与出货异常应优先处理。') }}</p></div
        ><ElButton v-if="!schoolScoped" :disabled="!selectedIds.length" @click="batchAcknowledge">{{
          uiText('批量确认（{0}）', selectedIds.length)
        }}</ElButton></div
      >
      <ElRow :gutter="10" class="filters">
        <ElCol :xs="24" :sm="12" :md="6" :lg="6" :xl="6"
          ><ElInput
            v-model="filter.keyword"
            clearable
            :placeholder="uiText('搜索设备、编号或故障内容')"
        /></ElCol>
        <ElCol :xs="12" :sm="6" :md="4" :lg="4" :xl="4"
          ><ElSelect v-model="filter.severity" clearable :placeholder="uiText('告警级别')"
            ><ElOption :label="uiText('严重')" value="critical" /><ElOption
              :label="uiText('警告')"
              value="warning" /><ElOption :label="uiText('提醒')" value="info" /></ElSelect
        ></ElCol>
        <ElCol :xs="12" :sm="6" :md="4" :lg="4" :xl="4"
          ><ElSelect v-model="filter.source" clearable :placeholder="uiText('告警来源')"
            ><ElOption
              v-for="item in sources"
              :key="item"
              :label="uiText(item)"
              :value="item" /></ElSelect
        ></ElCol>
        <ElCol :xs="12" :sm="6" :md="4" :lg="4" :xl="4"
          ><ElSelect v-model="filter.status" clearable :placeholder="uiText('处理状态')"
            ><ElOption :label="uiText('待处理')" value="pending" /><ElOption
              :label="uiText('处理中')"
              value="processing" /><ElOption :label="uiText('已恢复')" value="resolved" /></ElSelect
        ></ElCol>
        <ElCol :xs="12" :sm="6" :md="3" :lg="3" :xl="3"
          ><ElButton class="full-button" @click="resetFilters">{{
            uiText('重置')
          }}</ElButton></ElCol
        >
      </ElRow>
      <ElTable
        :data="filteredAlerts"
        row-key="id"
        @selection-change="(rows) => (selectedIds = rows.map((row: AlertRecord) => row.id))"
      >
        <ElTableColumn v-if="!schoolScoped" type="selection" width="46" /><ElTableColumn
          prop="time"
          :label="schoolScoped ? uiText('发生时间') : uiText('发生时间（示例）')"
          width="170"
        />
        <ElTableColumn :label="uiText('级别')" width="90"
          ><template #default="{ row }"
            ><ElTag :type="getSeverity(row.severity).type">{{
              getSeverity(row.severity).label
            }}</ElTag></template
          ></ElTableColumn
        >
        <ElTableColumn :label="uiText('设备')" min-width="210"
          ><template #default="{ row }"
            ><div class="device-cell"
              ><strong>{{ row.device }}</strong
              ><span>{{ row.code }} · {{ row.school }}</span></div
            ></template
          ></ElTableColumn
        >
        <ElTableColumn
          prop="source"
          :formatter="(row: AlertRecord) => uiText(row.source)"
          :label="uiText('来源')"
          width="130"
        /><ElTableColumn
          prop="title"
          :label="uiText('告警与故障')"
          min-width="240"
          show-overflow-tooltip
        />
        <ElTableColumn :label="uiText('持续时间')" width="110"
          ><template #default="{ row }">{{ durationText(row.duration) }}</template></ElTableColumn
        >
        <ElTableColumn :label="uiText('状态')" width="100"
          ><template #default="{ row }"
            ><ElTag :type="getStatus(row.status).type" effect="plain">{{
              getStatus(row.status).label
            }}</ElTag></template
          ></ElTableColumn
        >
        <ElTableColumn :label="uiText('操作')" width="190" fixed="right"
          ><template #default="{ row }"
            ><ElButton link type="primary" @click="openDetail(row)">{{
              uiText('查看详情')
            }}</ElButton
            ><ElButton
              v-if="!schoolScoped && row.status === 'pending'"
              link
              type="primary"
              @click="acknowledge(row)"
              >{{ uiText('确认') }}</ElButton
            ><ElButton
              v-if="!schoolScoped && row.status !== 'resolved'"
              link
              type="success"
              @click="resolve(row)"
              >{{ uiText('标记恢复') }}</ElButton
            ></template
          ></ElTableColumn
        >
      </ElTable>
    </ElCard>

    <ElDrawer v-model="drawerVisible" :title="uiText('告警与故障详情')" size="min(680px, 92vw)">
      <template v-if="activeAlert">
        <div class="drawer-title"
          ><div
            ><ElTag :type="severityMeta[activeAlert.severity].type">{{
              severityMeta[activeAlert.severity].label
            }}</ElTag
            ><h2>{{ activeAlert.title }}</h2></div
          ><ElTag :type="statusMeta[activeAlert.status].type" effect="plain">{{
            statusMeta[activeAlert.status].label
          }}</ElTag></div
        >
        <ElDescriptions :column="2" border
          ><ElDescriptionsItem :label="uiText('告警编号')">{{ activeAlert.id }}</ElDescriptionsItem
          ><ElDescriptionsItem :label="uiText('来源')">{{
            uiText(activeAlert.source)
          }}</ElDescriptionsItem
          ><ElDescriptionsItem :label="uiText('设备')">{{ activeAlert.device }}</ElDescriptionsItem
          ><ElDescriptionsItem :label="uiText('设备编号')">{{
            activeAlert.code
          }}</ElDescriptionsItem
          ><ElDescriptionsItem :label="uiText('所属学校')" :span="2">{{
            activeAlert.school
          }}</ElDescriptionsItem
          ><ElDescriptionsItem :label="uiText('发生时间')">{{
            activeAlert.time
          }}</ElDescriptionsItem
          ><ElDescriptionsItem :label="uiText('最后上报')">{{
            activeAlert.lastReport
          }}</ElDescriptionsItem
          ><ElDescriptionsItem :label="uiText('持续时间')">{{
            durationText(activeAlert.duration)
          }}</ElDescriptionsItem
          ><ElDescriptionsItem :label="uiText('数据状态')">{{
            activeAlert.dataState
          }}</ElDescriptionsItem></ElDescriptions
        >
        <section class="drawer-section"
          ><h3>{{ uiText('故障说明') }}</h3
          ><p>{{ activeAlert.description }}</p></section
        >
        <section class="drawer-section"
          ><h3>{{ uiText('影响范围') }}</h3
          ><ElAlert
            :title="activeAlert.impact"
            :type="activeAlert.severity === 'critical' ? 'error' : 'warning'"
            :closable="false"
            show-icon
        /></section>
        <section class="drawer-section"
          ><h3>{{ uiText('建议排查步骤') }}</h3
          ><ElSteps
            direction="vertical"
            :active="activeAlert.status === 'resolved' ? activeAlert.steps.length : 1"
            finish-status="success"
            ><ElStep v-for="step in activeAlert.steps" :key="step" :title="step" /></ElSteps
        ></section>
        <section class="drawer-section"
          ><h3>{{ uiText('处理记录') }}</h3
          ><ElTimeline
            ><ElTimelineItem
              v-for="log in activeAlert.logs"
              :key="log.time + log.text"
              :timestamp="log.time"
              :type="log.type"
              >{{ log.text }}</ElTimelineItem
            ></ElTimeline
          ></section
        >
      </template>
      <template #footer
        ><ElButton @click="drawerVisible = false">{{ uiText('关闭') }}</ElButton
        ><ElButton
          v-if="!schoolScoped && activeAlert?.status === 'pending'"
          type="primary"
          @click="acknowledge(activeAlert)"
          >{{ uiText('确认告警') }}</ElButton
        ><ElButton
          v-if="!schoolScoped && activeAlert && activeAlert.status !== 'resolved'"
          type="success"
          @click="resolve(activeAlert)"
          >{{ uiText('标记已恢复') }}</ElButton
        ></template
      >
    </ElDrawer>
  </div>
</template>

<script setup lang="ts">
  import { uiText } from '@/locales/labels'
  import { useUserStore } from '@/store/modules/user'
  const schoolScoped = Boolean(useUserStore().info.schoolId)
  import { computed, reactive, ref } from 'vue'
  import { ElMessage } from 'element-plus'
  import ArtStatsCard from '@/components/core/cards/art-stats-card/index.vue'
  import ArtLineChart from '@/components/core/charts/art-line-chart/index.vue'
  import ArtRingChart from '@/components/core/charts/art-ring-chart/index.vue'

  defineOptions({ name: 'DeviceAlert' })
  import {
    alerts,
    saveAlerts,
    loadAlerts,
    type Severity,
    type Status,
    type AlertRecord
  } from './records'
  const severityMeta = {
    critical: { label: uiText('严重'), type: 'danger' as const },
    warning: { label: uiText('警告'), type: 'warning' as const },
    info: { label: uiText('提醒'), type: 'info' as const }
  }
  const statusMeta = {
    pending: { label: uiText('待处理'), type: 'danger' as const },
    processing: { label: uiText('处理中'), type: 'warning' as const },
    resolved: { label: uiText('已恢复'), type: 'success' as const }
  }
  const getSeverity = (severity: Severity) => severityMeta[severity]
  const getStatus = (status: Status) => statusMeta[status]
  const filter = reactive({ keyword: '', severity: '', source: '', status: '' })
  function durationText(value: string) {
    const hours = /^(\d+) 小时 (\d+) 分$/.exec(value)
    if (hours) return uiText('{0} 小时 {1} 分', hours[1], hours[2])
    const minutes = /^(\d+) 分钟$/.exec(value)
    return minutes ? uiText('{0} 分钟', minutes[1]) : uiText(value)
  }

  const sources = [
    '设备连接',
    '系统资源',
    '触控屏幕',
    '3D 打印机',
    '奖励出货机',
    'AI 数字人',
    '内容同步'
  ]
  const selectedIds = ref<string[]>([]),
    drawerVisible = ref(false),
    activeAlert = ref<AlertRecord>()
  const summary = computed(() => [
    {
      label: uiText('待处理'),
      value: alerts.value.filter((item) => item.status === 'pending').length,
      icon: 'ri:alarm-warning-line',
      style: 'bg-danger'
    },
    {
      label: uiText('严重故障'),
      value: alerts.value.filter(
        (item) => item.severity === 'critical' && item.status !== 'resolved'
      ).length,
      icon: 'ri:error-warning-line',
      style: 'bg-danger'
    },
    {
      label: uiText('处理中'),
      value: alerts.value.filter((item) => item.status === 'processing').length,
      icon: 'ri:loader-4-line',
      style: 'bg-warning'
    },
    {
      label: uiText('今日已恢复'),
      value: alerts.value.filter((item) => item.status === 'resolved').length,
      icon: 'ri:checkbox-circle-line',
      style: 'bg-success'
    }
  ])
  const filteredAlerts = computed(() =>
    alerts.value.filter(
      (item) =>
        (!filter.keyword ||
          `${item.device} ${item.code} ${item.title}`
            .toLowerCase()
            .includes(filter.keyword.toLowerCase())) &&
        (!filter.severity || item.severity === filter.severity) &&
        (!filter.source || item.source === filter.source) &&
        (!filter.status || item.status === filter.status)
    )
  )
  const trendTimes = [
    '11:00',
    '14:00',
    '17:00',
    '20:00',
    '23:00',
    '02:00',
    '05:00',
    '08:00',
    '10:30'
  ]
  const trendSeries = [
    { name: uiText('严重'), data: [0, 0, 0, 0, 0, 0, 0, 0, 1] },
    { name: uiText('警告'), data: [0, 1, 0, 0, 0, 0, 0, 1, 3] },
    { name: uiText('提醒'), data: [1, 0, 1, 0, 0, 0, 0, 1, 0] }
  ]
  const sourceDistribution = [
    { name: uiText('设备与资源'), value: 3 },
    { name: uiText('3D 打印机'), value: 2 },
    { name: uiText('奖励出货机'), value: 2 },
    { name: uiText('触控屏幕'), value: 1 }
  ]
  function openDetail(row: AlertRecord) {
    activeAlert.value = row
    drawerVisible.value = true
  }
  async function acknowledge(row: AlertRecord) {
    row.status = 'processing'
    row.logs.push({ time: '09-09 10:31:00', text: '当前管理员已确认告警（演示）', type: 'primary' })
    await saveAlerts()
    ElMessage.success(uiText('告警已确认'))
  }
  async function resolve(row: AlertRecord) {
    row.status = 'resolved'
    row.duration = '已恢复'
    row.logs.push({
      time: '09-09 10:32:00',
      text: '当前管理员标记故障已恢复（演示）',
      type: 'success'
    })
    await saveAlerts()
    ElMessage.success(uiText('已标记为恢复'))
  }
  async function batchAcknowledge() {
    alerts.value
      .filter((item) => selectedIds.value.includes(item.id) && item.status === 'pending')
      .forEach((item) => {
        item.status = 'processing'
      })
    selectedIds.value = []
    await saveAlerts()
    ElMessage.success(uiText('已批量确认待处理告警'))
  }
  function resetFilters() {
    Object.assign(filter, { keyword: '', severity: '', source: '', status: '' })
  }
  async function refresh() {
    await loadAlerts(schoolScoped)
    ElMessage.success(schoolScoped ? uiText('数据已刷新') : uiText('演示数据已刷新'))
  }
</script>

<style scoped lang="scss">
  .alert-page {
    min-height: var(--art-full-height);
    padding: 20px;
  }

  .page-heading,
  .title-line,
  .header-actions,
  .card-heading,
  .drawer-title {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    align-items: center;
    justify-content: space-between;
  }

  .title-line {
    justify-content: flex-start;
  }

  h1 {
    font-size: 22px;
  }

  h2 {
    margin: 0;
    font-size: 16px;
  }

  h3 {
    font-size: 14px;
  }

  .page-heading p,
  .card-heading p {
    margin: 6px 0 0;
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }

  .header-actions .el-tag {
    display: inline-flex;
    gap: 5px;
  }

  .summary-row,
  .charts-row,
  .filters {
    row-gap: 10px;
    margin-top: 20px;
  }

  .urgent-alert {
    margin-top: 10px;
  }

  .chart-card,
  .list-card {
    border-radius: 10px;
  }

  .chart-card {
    height: 100%;
  }

  .list-card {
    margin-top: 10px;
  }

  .filters {
    margin-bottom: 16px;
  }

  .filters .el-select,
  .full-button {
    width: 100%;
  }

  .device-cell strong,
  .device-cell span {
    display: block;
  }

  .device-cell span {
    margin-top: 4px;
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }

  .drawer-title {
    margin-bottom: 20px;
  }

  .drawer-title > div {
    display: flex;
    gap: 10px;
    align-items: center;
  }

  .drawer-title h2 {
    font-size: 18px;
  }

  .drawer-section {
    margin-top: 24px;
  }

  .drawer-section > p {
    padding: 14px;
    line-height: 1.8;
    background: var(--el-fill-color-light);
    border-radius: 8px;
  }

  @media (width <= 640px) {
    .alert-page {
      padding: 14px;
    }

    .header-actions {
      width: 100%;
    }
  }
</style>
