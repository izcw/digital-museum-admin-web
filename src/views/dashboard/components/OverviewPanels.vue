<template>
  <div class="board-row">
    <DashboardPanel
      v-if="calls"
      class="wide"
      title="问答趋势"
      :note="'近 ' + data.days + ' 天 · 按提问时间统计'"
      :to="['AiUsageStats', 'AiConversationRecords']"
    >
      <div class="metrics">
        <div
          ><small>问答总轮次</small><strong>{{ format(totals.turns) }}</strong></div
        >
        <div
          ><small>会话数</small><strong>{{ format(calls.sessions) }}</strong></div
        >
        <div
          ><small>设备问答</small><strong>{{ format(totals.terminal) }}</strong></div
        >
        <div
          ><small>调试问答</small><strong>{{ format(totals.debug) }}</strong></div
        >
        <div v-if="totals.archive"
          ><small>历史归档</small><strong>{{ format(totals.archive) }}</strong></div
        >
      </div>
      <ArtLineChart
        v-if="totals.turns"
        :key="data.asOf"
        :data="series"
        :x-axis-data="calls.series.map((p) => p.day.slice(5))"
        :colors="[setting.systemThemeColor, '#19c7ac', '#ffaf20']"
        :animated="false"
        show-last-label
        :show-legend="true"
        :show-area-color="true"
        :show-axis-line="false"
        :smooth="false"
        symbol="circle"
        :symbol-size="5"
        height="205px"
      />
      <ElEmpty v-else description="该时段暂无问答" :image-size="80" />
    </DashboardPanel>

    <DashboardPanel
      v-if="devices"
      title="设备在线率"
      note="最近 60 秒内收到心跳视为在线"
      to="DeviceList"
    >
      <BreakdownRing
        :items="[
          { name: '在线', value: devices.online },
          { name: '离线', value: devices.offline },
          { name: '未上报', value: devices.unknown }
        ]"
        :colors="['#19c7ac', '#ffaf20', '#a4afc3']"
        :center="ratio(devices.online, devices.total)"
        label="在线率"
      />
      <DeviceCounts :data="data" class="footer-metrics" />
    </DashboardPanel>

    <DashboardPanel
      v-if="ranking || data.guides"
      title="数字人互动"
      :note="ranking ? '近 ' + data.days + ' 天 · 问答轮次前五（含调试）' : '数字人与场景配置'"
      to="AiDigitalList"
    >
      <div v-if="ranking?.length" class="ranking flex-fill">
        <div v-for="(item, i) in ranking" :key="item.name" class="rank-line">
          <span class="rank-num">{{ i + 1 }}</span>
          <span class="clip" :title="item.name">{{ item.name }}</span>
          <ElProgress
            :percentage="percentage(item.turns, ranking[0].turns)"
            :show-text="false"
            :stroke-width="7"
          />
          <strong>{{ format(item.turns) }}</strong>
        </div>
      </div>
      <ElEmpty v-else-if="ranking" description="该时段暂无互动" :image-size="68" />
      <div v-if="data.guides" class="metrics" :class="{ 'footer-metrics': ranking }">
        <div
          ><small>数字人</small><strong>{{ format(data.guides.total) }}</strong></div
        >
        <div
          ><small>场景</small><strong>{{ format(data.guides.scenes) }}</strong></div
        >
        <div
          ><small>已发布导览</small><strong>{{ format(data.guides.published) }}</strong></div
        >
      </div>
    </DashboardPanel>
  </div>
</template>

<script setup lang="ts">
  import type { DashboardData } from '@/api/dashboard'
  import { useSettingStore } from '@/store/modules/setting'
  import { format, percentage, ratio, turnTotals } from '../metrics'
  import BreakdownRing from './BreakdownRing.vue'
  import DashboardPanel from './DashboardPanel.vue'
  import DeviceCounts from './DeviceCounts.vue'

  const props = defineProps<{ data: DashboardData }>()
  const setting = useSettingStore()
  const devices = computed(() => props.data.devices)
  const calls = computed(() => props.data.activity?.calls)
  const ranking = computed(() => props.data.activity?.guides)
  const totals = computed(() => turnTotals(calls.value?.series ?? []))
  const series = computed(() => {
    const days = calls.value?.series ?? []
    const result = [
      { name: '设备问答', data: days.map((p) => p.terminal) },
      { name: '调试问答', data: days.map((p) => p.debug) }
    ]
    if (totals.value.archive) result.push({ name: '历史归档', data: days.map((p) => p.archive) })
    return result
  })
</script>
