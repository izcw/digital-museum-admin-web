<template>
  <div class="board-row">
    <DashboardPanel
      v-if="ranking || data.guides"
      :title="uiText('数字人互动')"
      :hint="uiText('按所选时段内的问答轮次排名，含调试问答，最多展示五位。')"
      to="AiDigitalList"
    >
      <div v-if="ranking?.length" class="ranking flex-fill">
        <div v-for="(item, i) in ranking" :key="item.name" class="rank-line">
          <span class="rank-num">{{ i + 1 }}</span>
          <span class="clip" :title="item.name">{{ item.name }}</span>
          <ElProgress
            :percentage="percentage(item.turns, ranking[0].turns)"
            :show-text="false"
            :stroke-width="6"
          />
          <strong>{{ format(item.turns) }}</strong>
        </div>
      </div>
      <ElEmpty v-else-if="ranking" :description="uiText('该时段暂无互动')" :image-size="68" />
      <div v-if="data.guides" class="metrics" :class="{ 'footer-metrics': ranking }">
        <div
          ><small>{{ uiText('数字人') }}</small
          ><strong>{{ format(data.guides.total) }}</strong></div
        >
        <div
          ><small>{{ uiText('场景') }}</small
          ><strong>{{ format(data.guides.scenes) }}</strong></div
        >
        <div
          ><small>{{ uiText('已发布导览') }}</small
          ><strong>{{ format(data.guides.published) }}</strong></div
        >
      </div>
    </DashboardPanel>

    <DashboardPanel v-if="outcomes" :title="uiText('问答结果')" :hint="period" to="AiUsageStats">
      <div v-if="total" class="outcome-summary flex-fill">
        <div class="result-value">
          <strong>{{ ratio(outcomes.completed, total) }}</strong>
          <span>{{ uiText('完成率') }}</span>
        </div>
        <ElProgress
          :percentage="percentage(outcomes.completed, total)"
          :show-text="false"
          :stroke-width="7"
        />
        <div class="outcome-list">
          <div v-for="item in outcomeItems" :key="item.name">
            <span>{{ item.name }}</span
            ><strong>{{ format(item.value) }}</strong>
          </div>
        </div>
      </div>
      <ElEmpty v-else :description="uiText('该时段暂无问答')" :image-size="66" />
    </DashboardPanel>
    <DashboardPanel
      v-if="cost || latency"
      :title="uiText('AI 用量与响应')"
      :hint="period + uiText('。平均耗时仅统计有计时记录的轮次。')"
      to="AiUsageStats"
    >
      <div v-if="cost" class="usage-cost flex-fill">
        <div class="metrics">
          <div
            ><small>{{ uiText('已统计 Token') }}</small
            ><strong>{{ format(cost.tokens) }}</strong></div
          >
          <div
            ><small>{{ uiText('估算费用（元）') }}</small
            ><strong>{{ amount }}</strong></div
          >
        </div>
        <p class="board-hint">{{ coverage }}</p>
      </div>
      <div v-if="latency" class="metrics" :class="{ 'footer-metrics': cost }">
        <div
          ><small>{{ uiText('首段文字') }}</small
          ><strong>{{ duration(latency.firstText) }}</strong></div
        >
        <div
          ><small>{{ uiText('首次出声') }}</small
          ><strong>{{ duration(latency.firstSound) }}</strong></div
        >
        <div
          ><small>{{ uiText('音频就绪') }}</small
          ><strong>{{ duration(latency.ready) }}</strong></div
        >
      </div>
    </DashboardPanel>
  </div>
</template>

<script setup lang="ts">
  import { uiText } from '@/locales/labels'
  import type { DashboardData } from '@/api/dashboard'
  import { format, ratio, percentage } from '../metrics'
  import DashboardPanel from './DashboardPanel.vue'
  const props = defineProps<{ data: DashboardData }>()
  const ranking = computed(() => props.data.activity?.guides)
  const period = computed(() => uiText('近 {0} 天 · 含调试问答', props.data.days))
  const outcomes = computed(() => props.data.activity?.outcomes)
  const latency = computed(() => props.data.activity?.latency)
  const cost = computed(() => props.data.activity?.cost)
  const coverage = computed(() => {
    if (!cost.value) return ''
    const { tokenTurns, costTurns, partial } = cost.value
    const text =
      tokenTurns === costTurns
        ? uiText('Token 和费用覆盖 {0} 轮', format(costTurns))
        : uiText('Token 覆盖 {0} 轮，费用覆盖 {1} 轮', format(tokenTurns), format(costTurns))
    return partial ? text + uiText('，其中 {0} 轮仅统计部分费用', format(partial)) : text
  })
  const total = computed(() => Object.values(outcomes.value ?? {}).reduce((sum, n) => sum + n, 0))
  const outcomeItems = computed(() => {
    const o = outcomes.value!
    return [
      { name: uiText('已完成'), value: o.completed },
      { name: uiText('生成失败'), value: o.failed },
      { name: uiText('语音失败'), value: o.speechFailed },
      { name: uiText('已拦截'), value: o.blocked },
      { name: uiText('已取消'), value: o.cancelled },
      { name: uiText('其他'), value: o.other }
    ]
  })
  const duration = (v: number | null) =>
    v === null ? '—' : v < 1000 ? format(v) + ' ms' : (v / 1000).toFixed(2) + ' s'
  const amount = computed(() => {
    const value = cost.value?.amount
    return value == null ? '—' : value > 0 && value < 0.0001 ? '<0.0001' : value.toFixed(4)
  })
</script>
