<template>
  <div class="board-row">
    <DashboardPanel v-if="outcomes" title="问答结果" :note="period" to="AiUsageStats">
      <BreakdownRing
        :items="outcomeItems"
        :colors="['#19c7ac', '#fa716a', '#ffaf20', '#7b92e8', '#a4afc3', '#62b7e8']"
        :center="ratio(outcomes.completed, total)"
        label="完成率"
      />
    </DashboardPanel>
    <DashboardPanel v-if="cost || latency" title="AI 用量与响应" :note="period" to="AiUsageStats">
      <div v-if="cost" class="metrics">
        <div
          ><small>已统计 Token</small><strong>{{ format(cost.tokens) }}</strong></div
        >
        <div>
          <small>估算费用（元）</small>
          <strong>{{ amount }}</strong>
        </div>
      </div>
      <p v-if="cost" class="board-hint">
        Token 统计覆盖 {{ format(cost.tokenTurns) }} 轮，费用覆盖
        {{ format(cost.costTurns) }} 轮<span v-if="cost.partial"
          >，其中 {{ format(cost.partial) }} 轮仅含部分费用</span
        >。
      </p>
      <div v-if="latency" class="metrics" :class="{ 'footer-metrics': cost }">
        <div
          ><small>首段文字</small><strong>{{ duration(latency.firstText) }}</strong></div
        >
        <div
          ><small>首次出声</small><strong>{{ duration(latency.firstSound) }}</strong></div
        >
        <div
          ><small>音频就绪</small><strong>{{ duration(latency.ready) }}</strong></div
        >
      </div>
      <p v-if="latency" class="board-hint">平均耗时仅统计有计时记录的轮次。</p>
    </DashboardPanel>
    <DashboardPanel
      v-if="data.models"
      title="模型配置"
      note="按保存的配置统计，连接状态以测试结果为准"
    >
      <div class="detail-list flex-fill">
        <DashboardLink
          v-for="model in data.models"
          :key="model.purpose"
          :to="modelInfo[model.purpose].route"
          class="detail-row"
        >
          <span class="soft-icon"><ArtSvgIcon :icon="modelInfo[model.purpose].icon" /></span>
          <div class="detail-copy">
            <strong>{{ modelInfo[model.purpose].title }}</strong>
            <small
              >{{ model.purpose === 'vector' ? '已生效' : '已启用' }} {{ model.enabled }} /
              {{ model.total }}</small
            >
          </div>
          <ElTag
            v-if="model.total"
            :type="model.configured === model.total ? 'success' : 'warning'"
            size="small"
          >
            凭据 {{ model.configured }} / {{ model.total }}
          </ElTag>
          <ElTag v-else type="info" size="small">未配置</ElTag>
        </DashboardLink>
      </div>
    </DashboardPanel>
  </div>
</template>

<script setup lang="ts">
  import type { DashboardData } from '@/api/dashboard'
  import { format, ratio } from '../metrics'
  import BreakdownRing from './BreakdownRing.vue'
  import DashboardPanel from './DashboardPanel.vue'
  import DashboardLink from './DashboardLink.vue'

  const props = defineProps<{ data: DashboardData }>()
  const period = computed(() => '近 ' + props.data.days + ' 天 · 含调试问答')
  const outcomes = computed(() => props.data.activity?.outcomes)
  const latency = computed(() => props.data.activity?.latency)
  const cost = computed(() => props.data.activity?.cost)
  const total = computed(() => Object.values(outcomes.value ?? {}).reduce((sum, n) => sum + n, 0))
  const outcomeItems = computed(() => {
    const o = outcomes.value!
    return [
      { name: '已完成', value: o.completed },
      { name: '生成失败', value: o.failed },
      { name: '语音失败', value: o.speechFailed },
      { name: '已拦截', value: o.blocked },
      { name: '已取消', value: o.cancelled },
      { name: '其他', value: o.other }
    ]
  })
  const duration = (v: number | null) =>
    v === null ? '—' : v < 1000 ? format(v) + ' ms' : (v / 1000).toFixed(2) + ' s'
  const amount = computed(() => {
    const value = cost.value?.amount
    return value == null ? '—' : value > 0 && value < 0.0001 ? '<0.0001' : value.toFixed(4)
  })
  const modelInfo = {
    chat: { title: '多模态理解模型', icon: 'ri:openai-line', route: 'LLM' },
    tts: { title: '语音合成模型', icon: 'ri:voiceprint-line', route: 'AiModelTts' },
    vector: { title: '向量模型', icon: 'ri:share-line', route: 'AiEmbeddingModel' }
  }
</script>
