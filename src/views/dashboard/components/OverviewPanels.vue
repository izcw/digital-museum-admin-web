<template>
  <div v-if="calls || devices" class="board-row main-charts">
    <DashboardPanel
      v-if="calls"
      class="art-card trend-panel"
      :title="uiText('问答趋势')"
      :hint="
        uiText('按提问时间统计全部来源，日均包含今天和没有问答的日期。点击图例可切换曲线显示。')
      "
      :note="uiText('近 {0} 天', data.days)"
      :to="['AiUsageStats', 'AiConversationRecords']"
    >
      <template #link>{{ uiText('查看详情') }}</template>
      <div class="trend-bar">
        <div class="trend-volume">
          <span
            ><strong>{{ format(totals.turns) }}</strong> {{ uiText('轮问答') }}</span
          >
          <span
            ><strong>{{ format(calls.sessions) }}</strong> {{ uiText('次会话') }}</span
          >
          <div v-if="totals.peak" class="trend-facts">
            <span
              >{{ uiText('日均') }} <b>{{ format(totals.average) }}</b> {{ uiText('轮') }}</span
            >
            <span :title="totals.peak.turns ? totals.peak.day : undefined">
              {{ uiText('单日最高') }} <b>{{ format(totals.peak.turns) }}</b> {{ uiText('轮') }}
            </span>
          </div>
        </div>
        <SeriesLegend
          v-model="hidden"
          :items="sources"
          :aria-label="uiText('显示或隐藏问答来源')"
        />
      </div>
      <ArtLineChart
        v-if="shown.some((item) => totals[item.key])"
        :key="data.asOf + shown.map((s) => s.key).join('-')"
        :data="series"
        :x-axis-data="calls.series.map((p) => p.day.slice(5))"
        :colors="shown.map((s) => s.color)"
        :animated="false"
        show-last-label
        :show-area-color="true"
        :show-axis-line="false"
        :smooth="false"
        :line-width="2.5"
        symbol="circle"
        :symbol-size="4"
        height="var(--trend-height)"
      />
      <ElEmpty
        v-else
        class="empty-trend"
        :description="
          !shown.length
            ? uiText('请点选上方的问答来源')
            : totals.turns
              ? uiText('所选来源暂无问答')
              : uiText('该时段暂无问答')
        "
        :image-size="66"
      />
    </DashboardPanel>
    <DashboardPanel
      v-if="devices"
      class="art-card status-panel"
      :title="uiText('设备在线率')"
      :hint="uiText('最近 60 秒内收到心跳的设备视为在线。')"
      to="DeviceList"
    >
      <template #link>{{ uiText('设备列表') }}</template>
      <BreakdownRing
        :items="[
          { name: uiText('在线'), value: devices.online },
          { name: uiText('离线'), value: devices.offline },
          { name: uiText('未上报'), value: devices.unknown }
        ]"
        :colors="['#14b8a6', '#a4b5cf', '#e3e8f1']"
        :center="ratio(devices.online, devices.total)"
        :label="uiText('在线率')"
      />
      <DeviceCounts :data="data" class="footer-metrics" />
    </DashboardPanel>
  </div>
</template>

<script setup lang="ts">
  import { uiText } from '@/locales/labels'
  import type { DashboardData } from '@/api/dashboard'
  import { useSettingStore } from '@/store/modules/setting'
  import { format, ratio, turnProfile } from '../metrics'
  import BreakdownRing from './BreakdownRing.vue'
  import DashboardPanel from './DashboardPanel.vue'
  import DeviceCounts from './DeviceCounts.vue'
  import SeriesLegend from './SeriesLegend.vue'

  const props = defineProps<{ data: DashboardData }>()
  const setting = useSettingStore()
  const devices = computed(() => props.data.devices)
  const calls = computed(() => props.data.activity?.calls)
  const totals = computed(() => turnProfile(calls.value?.series ?? []))
  type Source = 'terminal' | 'debug' | 'archive'
  const hidden = ref<string[]>([])
  const sources = computed(() => {
    const list: { key: Source; name: string; color: string }[] = [
      { key: 'terminal', name: uiText('设备问答'), color: '#14b8a6' },
      { key: 'debug', name: uiText('调试问答'), color: setting.systemThemeColor }
    ]
    if (totals.value.archive)
      list.push({ key: 'archive', name: uiText('历史归档'), color: '#e8a342' })
    return list.map((item) => ({ ...item, value: format(totals.value[item.key]) }))
  })
  const shown = computed(() => sources.value.filter((item) => !hidden.value.includes(item.key)))
  const series = computed(() =>
    shown.value.map(({ name, key }) => ({
      name,
      data: calls.value?.series.map((p) => p[key]) ?? []
    }))
  )

  watch(
    () => props.data.days,
    () => {
      hidden.value = []
    }
  )
</script>
