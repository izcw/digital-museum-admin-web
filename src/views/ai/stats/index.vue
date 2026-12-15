<template>
  <section class="usage-page" :aria-label="uiText('AI 使用统计')">
    <form v-if="access.length" class="filters" @submit.prevent="applyFilters">
      <label v-for="item in fields" :key="item.key"
        >{{ item.label }}
        <ElInput
          v-model="draft[item.key]"
          clearable
          :maxlength="100"
          :placeholder="uiText('全部{0}', item.label)"
          :aria-label="uiText('筛选{0}', item.label)"
        />
      </label>
      <div class="filter-actions">
        <ElButton type="primary" native-type="submit">{{ uiText('筛选') }}</ElButton>
        <ElButton text native-type="button" @click="reset">{{ uiText('重置') }}</ElButton>
      </div>
      <ElButton
        class="refresh"
        native-type="button"
        :icon="Refresh"
        :loading="loading"
        @click="attempt++"
        >{{ uiText('刷新') }}</ElButton
      >
    </form>
    <ElEmpty v-if="!access.length" :description="uiText('暂无统计查看权限')" />
    <ElSkeleton v-else-if="loading" :rows="7" animated />
    <ElResult v-else-if="error" icon="warning" :title="uiText('使用统计加载失败')"
      ><template #extra
        ><ElButton @click="attempt++">{{ uiText('重试') }}</ElButton></template
      ></ElResult
    >
    <ElEmpty v-else-if="!stats?.total" :description="uiText('当前范围暂无问答统计')" />
    <template v-else-if="stats">
      <article class="panel">
        <div class="section-head"
          ><h3>{{ uiText('历史用量总览') }}</h3
          ><small>{{ uiText('共 {0} 轮', count(stats.total)) }}</small></div
        >
        <div class="overview">
          <div v-if="can('calls')" class="metric"
            ><span>{{ uiText('问答轮次') }}</span
            ><strong>{{ count(stats.total) }}</strong></div
          >
          <template v-if="can('cost') && stats.totals">
            <div class="metric"
              ><span>{{ uiText('总 Token') }}</span
              ><strong>{{ count(stats.totals.tokens) }}</strong
              ><small>{{
                uiText('{0} / {1} 轮有用量记录', count(stats.totals.tokenTurns), count(stats.total))
              }}</small></div
            >
            <div class="metric"
              ><span>{{ uiText('平均每条 Token') }}</span
              ><strong>{{ averageTokens }}</strong
              ><small>{{ uiText('按有 Token 记录的问答轮次计算') }}</small></div
            >
            <div class="metric"
              ><span>{{ uiText('预估总费用') }}</span
              ><strong>{{ money(stats.totals.cost) }}</strong
              ><small
                >{{
                  uiText(
                    '{0} / {1} 轮有费用记录',
                    count(stats.totals.costTurns),
                    count(stats.total)
                  )
                }}<span v-if="stats.totals.partialCostTurns">{{
                  uiText('，其中 {0} 轮为部分费用', count(stats.totals.partialCostTurns))
                }}</span></small
              ></div
            >
            <div class="metric"
              ><span>{{ uiText('平均每题费用') }}</span
              ><strong>{{ money(averageCost) }}</strong
              ><small>{{ uiText('按记录到费用的轮次计算') }}</small></div
            >
          </template>
          <div v-if="can('errors') && stats.outcomes" class="metric"
            ><span>{{ uiText('失败轮次') }}</span
            ><strong>{{
              count((stats.outcomes.failed || 0) + (stats.outcomes.speechFailed || 0))
            }}</strong></div
          >
          <div v-if="can('latency') && stats.timings" class="metric"
            ><span>{{ uiText('平均首次出声') }}</span
            ><strong>{{ duration(stats.timings.firstSoundMean) }}</strong
            ><small>{{
              uiText('{0} 轮有播放记录', count(stats.timings.firstSoundCount))
            }}</small></div
          >
        </div>
        <div class="mix-grid" v-if="mixCharts.length">
          <MetricBreakdown
            v-for="chart in mixCharts"
            :key="chart.title"
            :title="chart.title"
            :parts="chart.parts"
            :format="chart.format"
          />
        </div>
      </article>
      <TokenHistory
        v-if="can('cost') && stats.tokenHistory && stats.totals"
        :history="stats.tokenHistory"
        :total="stats.totals.tokens"
      />
      <article v-if="can('latency') && stats.timings" class="panel">
        <div class="section-head"
          ><h3>{{ uiText('回答耗时') }}</h3
          ><small>{{
            uiText('完整音频就绪 {0} / {1} 轮', stats.timings.readyCount, stats.total)
          }}</small></div
        >
        <dl class="latencies"
          ><div v-for="[label, value] in latencyRows" :key="label"
            ><dt>{{ label }}</dt
            ><dd>{{ value }}</dd></div
          ></dl
        >
      </article>
      <article v-if="stats.recent?.length && metricOptions.length" class="panel">
        <div class="section-head"
          ><div
            ><h3>{{ uiText('历史趋势') }}</h3
            ><small>{{
              uiText('最近 {0} 轮 · {1}', stats.recent.length, currentMetric?.unit)
            }}</small></div
          >
          <ElSelect v-model="selected" :aria-label="uiText('趋势指标')" class="metric-select"
            ><ElOption
              v-for="item in metricOptions"
              :key="item.key"
              :label="item.label"
              :value="item.key"
          /></ElSelect>
        </div>
        <UsageTrend
          v-if="plot.some(known)"
          :key="selected"
          :data="plot"
          :labels="labels"
          :label="currentMetric?.label || uiText('趋势')"
        />
        <ElEmpty v-else :image-size="52" :description="uiText('最近这些轮次未记录该指标')" />
        <details class="turns"
          ><summary>{{ uiText('查看趋势数据') }}</summary>
          <table
            ><thead
              ><tr
                ><th>{{ uiText('轮次') }}</th
                ><th>{{ uiText('时间') }}</th
                ><th>{{ currentMetric?.label }}</th
                ><th v-if="mayBrowse">{{ uiText('操作') }}</th></tr
              ></thead
            >
            <tbody
              ><tr v-for="(row, i) in stats.recent" :key="row.id || i"
                ><td>{{ i + 1 }}</td
                ><td>{{ formatDateTime(row.askedAt) }}</td
                ><td>{{ currentMetric?.format(row[selected]) }}</td
                ><td v-if="mayBrowse"
                  ><RouterLink v-if="row.id && row.sessionId" :to="recordLink(row)">{{
                    uiText('查看本轮记录')
                  }}</RouterLink></td
                ></tr
              ></tbody
            ></table
          >
        </details>
      </article>
      <article v-if="stats.days?.length && (can('calls') || can('latency'))" class="panel">
        <div class="section-head"
          ><h3>{{ uiText('按日趋势') }}</h3
          ><small>{{ uiText('近 {0} 天', stats.days.length) }}</small></div
        ><div class="daily">
          <figure v-if="can('calls') && dailyCounts.some(known)"
            ><figcaption>{{ uiText('每日问答轮次') }}</figcaption
            ><UsageTrend
              :data="dailyCounts"
              :labels="dates"
              :label="uiText('每日问答轮次')"
              height="164px"
          /></figure>
          <figure v-if="can('latency') && dailyLatency.some(known)"
            ><figcaption>{{ uiText('日均完整音频就绪耗时（ms）') }}</figcaption
            ><UsageTrend
              :data="dailyLatency"
              :labels="dates"
              :label="uiText('日均完整音频就绪耗时（ms）')"
              height="164px"
          /></figure>
        </div>
      </article>
      <article v-if="can('errors') && stats.failures" class="panel"
        ><div class="section-head"
          ><h3>{{ uiText('近期失败明细') }}</h3></div
        >
        <div class="table-wrap" v-if="stats.failures.length"
          ><table
            ><thead
              ><tr
                ><th>{{ uiText('时间') }}</th
                ><th>{{ uiText('设备') }}</th
                ><th>{{ uiText('模型') }}</th
                ><th>{{ uiText('原因') }}</th
                ><th v-if="mayBrowse">{{ uiText('操作') }}</th></tr
              ></thead
            ><tbody
              ><tr v-for="(row, i) in stats.failures" :key="row.id || i"
                ><td>{{ formatDateTime(row.askedAt) }}</td
                ><td>{{ row.deviceCode || '—' }}</td
                ><td>{{ row.model || '—' }}</td
                ><td>{{ row.reason || uiText('未归档原因') }}</td
                ><td v-if="mayBrowse"
                  ><RouterLink v-if="row.id && row.sessionId" :to="recordLink(row)">{{
                    uiText('查看详情')
                  }}</RouterLink></td
                ></tr
              ></tbody
            ></table
          ></div
        >
        <p v-else class="muted">{{ uiText('当前范围暂无失败记录') }}</p>
      </article>
      <details class="method panel"
        ><summary>{{ uiText('统计口径与计费') }}</summary>
        <p>{{
          uiText(
            '实时语音从结束录音起计，其他模式从提交起计。首段文字记录面板收到已审核正文的时间，首次出声记录播放器开始播放正文的时间，完整音频就绪记录成品可播放的时间。2 秒内起播率只计算已采集到首声的轮次。P95 是有观测值的第 95 百分位。'
          )
        }}</p>
        <p>{{
          uiText(
            '总 Token 合并识别、回答、相关问题和复核用量，音频输入和缓存命中已包含在输入用量中。费用按归档的各阶段单价及计费量估算，回听已归档音频不增加调用。缺失值显示为破折号，部分费用仅计入已知小计。'
          )
        }}</p>
      </details>
    </template>
  </section>
</template>
<script setup lang="ts">
  import { $t, uiText } from '@/locales'
  import { computed, reactive, ref, shallowRef, watch } from 'vue'
  import { useRoute, useRouter } from 'vue-router'
  import { Refresh } from '@element-plus/icons-vue'
  import TokenHistory from './TokenHistory.vue'
  import UsageTrend from './UsageTrend.vue'
  import { formatDateTime } from '@/utils/date'
  import { getUsageSummary, type UsageSummary, type UsageTurn } from '@/api/conversation-records'
  import MetricBreakdown from '../conversation/records/MetricBreakdown.vue'
  import {
    count,
    duration,
    money,
    known,
    costLabels,
    modeNames,
    statusNames,
    type ChartPart
  } from '../conversation/records/analytics'
  defineOptions({ name: 'AiUsageStats' })
  const route = useRoute(),
    router = useRouter()
  const access = computed(() =>
    Array.isArray(route.meta.usageStatsAccess) ? route.meta.usageStatsAccess : []
  )
  const can = (scope: 'calls' | 'cost' | 'errors' | 'latency') => access.value.includes(scope)
  const mayBrowse = computed(() =>
    router
      .getRoutes()
      .some(
        (r) =>
          r.name === 'AiConversationRecords' &&
          Array.isArray(r.meta.conversationAccess) &&
          r.meta.conversationAccess.includes('sessions')
      )
  )
  const recordLink = (row: Pick<UsageTurn, 'id' | 'sessionId'>) => ({
    name: 'AiConversationRecords',
    query: { sessionId: row.sessionId, turnId: row.id, view: 'analysis' }
  })
  const fields = [
    { key: 'schoolName', label: uiText('学校') },
    { key: 'deviceCode', label: uiText('设备') },
    { key: 'guideName', label: uiText('数字人') }
  ] as const
  const blank = () => ({ schoolName: '', deviceCode: '', guideName: '' })
  const draft = reactive(blank()),
    filters = ref(blank()),
    attempt = ref(0)
  function applyFilters() {
    filters.value = {
      schoolName: draft.schoolName.trim(),
      deviceCode: draft.deviceCode.trim(),
      guideName: draft.guideName.trim()
    }
  }
  function reset() {
    Object.assign(draft, blank())
    applyFilters()
  }
  const loading = ref(false),
    error = ref(false),
    stats = shallowRef<UsageSummary>()
  watch(
    [filters, access, attempt],
    async ([scope, grants], _, onCleanup) => {
      const abort = new AbortController()
      onCleanup(() => abort.abort())
      stats.value = undefined
      error.value = false
      loading.value = !!grants.length
      if (!grants.length) return
      try {
        const result = await getUsageSummary(
          Object.fromEntries(Object.entries(scope).filter(([, v]) => v)),
          abort.signal
        )
        if (!abort.signal.aborted) stats.value = result
      } catch {
        if (!abort.signal.aborted) error.value = true
      } finally {
        if (!abort.signal.aborted) loading.value = false
      }
    },
    { immediate: true }
  )
  const averageTokens = computed(() => {
    const totals = stats.value?.totals
    return totals && totals.tokenTurns > 0 && known(totals.tokens)
      ? (totals.tokens / totals.tokenTurns).toLocaleString('zh-CN', { maximumFractionDigits: 1 })
      : '—'
  })
  const averageCost = computed(() => {
    const t = stats.value?.totals
    return t?.costTurns && known(t.cost) ? t.cost / t.costTurns : null
  })
  const mixCharts = computed(() => {
    const s = stats.value,
      result: { title: string; parts: ChartPart[]; format: (v: unknown) => string }[] = []
    if (can('cost') && s?.totals?.costByStage)
      result.push({
        title: uiText('费用构成'),
        parts: Object.entries(costLabels).map(([key, label]) => ({
          label,
          value: s.totals?.costByStage?.[key as keyof typeof costLabels]
        })),
        format: money
      })
    if (can('calls') && s?.inputs)
      result.push({
        title: uiText('输入方式'),
        parts: Object.entries(s.inputs).map(([key, value]) => ({
          label: modeNames[key] || key,
          value
        })),
        format: count
      })
    if ((can('calls') || can('errors')) && s?.outcomes)
      result.push({
        title: uiText('生成结果'),
        parts: Object.entries(s.outcomes).map(([key, value]) => ({
          label: statusNames[key] || key,
          value
        })),
        format: count
      })
    return result
  })
  const latencyRows = computed(() => {
    const t = stats.value?.timings
    if (!t) return []
    return [
      [uiText('首段文字中位数'), duration(t.firstTextMedian)],
      [uiText('首段文字 P95'), duration(t.firstTextP95)],
      [uiText('首段文字有效样本'), count(t.firstTextCount) + ' / ' + stats.value?.total],
      [uiText('平均就绪'), duration(t.readyMean)],
      [uiText('最长就绪'), duration(t.readyMax)],
      [uiText('最短就绪'), duration(t.readyMin)],
      [uiText('就绪中位数'), duration(t.readyMedian)],
      [uiText('就绪 P95'), duration(t.readyP95)],
      [uiText('平均首次出声'), duration(t.firstSoundMean)],
      [uiText('首声 P95'), duration(t.firstSoundP95)],
      [
        uiText('2 秒内起播率'),
        t.firstSoundCount ? ((100 * t.withinTwoSeconds) / t.firstSoundCount).toFixed(1) + '%' : '—'
      ],
      [uiText('首声有效样本'), t.firstSoundCount + ' / ' + stats.value?.total]
    ]
  })
  const metrics = [
    {
      key: 'firstAnswerText',
      label: uiText('首段文字耗时'),
      unit: uiText('毫秒'),
      access: 'latency',
      format: duration
    },
    {
      key: 'ready',
      label: uiText('完整音频就绪耗时'),
      unit: uiText('毫秒'),
      access: 'latency',
      format: duration
    },
    {
      key: 'firstSound',
      label: uiText('首次出声耗时'),
      unit: uiText('毫秒'),
      access: 'latency',
      format: duration
    },
    { key: 'tokens', label: uiText('总 Token'), unit: 'Token', access: 'cost', format: count },
    {
      key: 'cost',
      label: uiText('预估费用'),
      unit: $t('common.currencyUnit'),
      access: 'cost',
      format: money
    }
  ] as const
  type MetricKey = (typeof metrics)[number]['key']
  const metricOptions = computed(() => metrics.filter((m) => can(m.access)))
  const selected = ref<MetricKey>('ready')
  watch(
    metricOptions,
    (items) => {
      if (items[0] && !items.some((item) => item.key === selected.value))
        selected.value = items[0].key
    },
    { immediate: true }
  )
  const currentMetric = computed(() => metricOptions.value.find((m) => m.key === selected.value))
  const labels = computed(() => (stats.value?.recent || []).map((_, i) => String(i + 1)))
  const plot = computed(() => (stats.value?.recent || []).map((row) => row[selected.value] ?? null))
  const dates = computed(() => (stats.value?.days || []).map((d) => d.day.slice(-5)))
  const dailyCounts = computed(() => (stats.value?.days || []).map((d) => d.turns ?? null))
  const dailyLatency = computed(() => (stats.value?.days || []).map((d) => d.meanMs ?? null))
</script>
<style scoped>
  .usage-page {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 16px;
    min-width: 0;
    color: var(--el-text-color-primary);
  }

  h3,
  p,
  dl,
  dd,
  figure {
    margin: 0;
  }

  h3 {
    font-size: 16px;
  }

  .filters,
  .panel {
    padding: 18px;
    background: var(--el-bg-color);
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 12px;
  }

  .section-head,
  .filters {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    align-items: center;
  }

  .section-head {
    justify-content: space-between;
    margin-bottom: 14px;
  }

  .section-head small,
  .metric small,
  .muted,
  .method p {
    font-size: 13px;
    color: var(--el-text-color-regular);
  }

  .method p {
    margin-top: 6px;
    line-height: 1.7;
  }

  .filters label {
    display: flex;
    gap: 8px;
    align-items: center;
    font-size: 13px;
    white-space: nowrap;
  }

  .filters .el-input {
    max-width: 170px;
  }

  .filter-actions {
    display: flex;
    gap: 6px;
  }

  .filters .refresh {
    margin-inline-start: auto;
  }

  .filters .el-button + .el-button {
    margin: 0;
  }

  .overview,
  .mix-grid,
  .latencies,
  .daily {
    display: grid;
    gap: 10px;
  }

  .overview {
    grid-template-columns: repeat(auto-fit, minmax(min(150px, 100%), 1fr));
  }

  .metric {
    display: grid;
    gap: 6px;
    align-content: start;
    min-height: 80px;
    padding: 12px 14px;
    background: var(--el-fill-color-lighter);
    border-radius: 8px;
  }

  .metric span,
  dt {
    font-size: 13px;
    color: var(--el-text-color-regular);
  }

  .metric strong {
    font-size: 22px;
    font-variant-numeric: tabular-nums;
  }

  .mix-grid,
  .daily {
    grid-template-columns: repeat(auto-fit, minmax(min(220px, 100%), 1fr));
    margin-top: 14px;
  }

  .daily figure {
    min-width: 0;
  }

  .daily figcaption {
    font-size: 13px;
  }

  .latencies {
    grid-template-columns: repeat(auto-fit, minmax(min(120px, 100%), 1fr));
  }

  .latencies div {
    padding: 10px 12px;
    background: var(--el-fill-color-lighter);
    border-radius: 8px;
  }

  .latencies dd {
    margin-top: 4px;
    font-weight: 600;
  }

  .metric-select {
    width: 170px;
  }

  .turns {
    margin-top: 10px;
  }

  .turns summary,
  .method summary {
    width: fit-content;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
  }

  .table-wrap,
  .turns {
    overflow-x: auto;
  }

  table {
    width: 100%;
    margin-top: 8px;
    font-size: 13px;
    text-align: left;
    border-spacing: 0;
  }

  th,
  td {
    padding: 8px;
    border-bottom: 1px solid var(--el-border-color-lighter);
  }

  th {
    color: var(--el-text-color-regular);
  }

  a {
    color: var(--el-color-primary);
  }

  @media (width <= 640px) {
    .filters label {
      display: grid;
      flex: 1 1 100%;
      grid-template-columns: 3em minmax(0, 1fr);
    }

    .filters .el-input {
      max-width: 100%;
    }

    .overview {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .metric {
      padding: 8px;
    }

    .metric strong {
      font-size: 17px;
    }

    .filters,
    .panel {
      padding: 12px;
    }

    .metric-select {
      width: 146px;
    }
  }
</style>
