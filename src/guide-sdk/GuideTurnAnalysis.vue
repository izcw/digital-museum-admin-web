<template>
  <details class="turn-analysis" open>
    <summary>
      <strong>本轮分析</strong>
      <span v-if="turn?.number != null" class="turn-number">第 {{ turn.number }} 轮</span>
      <span class="analysis-chevron" aria-hidden="true"></span>
    </summary>
    <template v-if="turn && hasMetrics">
      <dl
        v-if="known(metrics.firstAnswerText) || known(metrics.firstSound)"
        class="key-metrics"
        aria-label="本轮响应时间"
      >
        <div
          ><dt>首段文字</dt><dd>{{ duration(metrics.firstAnswerText) }}</dd></div
        >
        <div
          ><dt>首次出声</dt><dd>{{ duration(metrics.firstSound) }}</dd></div
        >
      </dl>
      <dl class="timings" aria-label="本轮处理耗时">
        <div v-for="[key, label, description] in detailStages" :key="key" :title="description">
          <dt>{{ label }}</dt>
          <dd>{{ isApplicable(key) ? duration(metrics[key]) : '不适用' }}</dd>
        </div>
        <div v-if="known(metrics.openingCandidateMs) && known(metrics.openingApprovedMs)">
          <dt>首句审核</dt
          ><dd>{{ duration(metrics.openingApprovedMs! - metrics.openingCandidateMs!) }}</dd>
        </div>
        <div v-if="known(metrics.packetToFirstSound)"
          ><dt>首包至播放</dt><dd>{{ duration(metrics.packetToFirstSound) }}</dd></div
        >
        <div v-if="known(metrics.splitHandoffGapMs)"
          ><dt>首段接播停顿</dt><dd>{{ duration(metrics.splitHandoffGapMs) }}</dd></div
        >
        <div v-if="known(metrics.bridgeHandoffGapMs)"
          ><dt>衔接段接播停顿</dt><dd>{{ duration(metrics.bridgeHandoffGapMs) }}</dd></div
        >
      </dl>
      <GuideTurnTimeline
        :live="live"
        :key="turn.trace?.startedAt ?? turn.number ?? undefined"
        :trace="turn.trace"
      />
      <table v-if="speechRows.length" class="speech-parts">
        <caption>分段播报</caption>
        <thead>
          <tr
            ><th scope="col">分段</th><th scope="col">字数</th><th scope="col">文字就绪</th
            ><th scope="col">合成耗时</th><th scope="col">状态</th></tr
          >
        </thead>
        <tbody>
          <tr v-for="(part, i) in speechRows" :key="i">
            <th scope="row">{{ speechPartNames[part.kind] || part.kind }}</th>
            <td>{{ count(part.chars) }}</td>
            <td>{{ duration(part.textReadyMs) }}</td>
            <td>{{ duration(part.synthesisMs) }}</td>
            <td
              ><span class="part-status" :data-status="part.status">{{
                statusNames[part.status || ''] || part.status || '—'
              }}</span></td
            >
          </tr>
        </tbody>
      </table>
      <dl v-if="known(breakdown.total) || known(breakdown.cost)" class="usage">
        <div v-if="known(breakdown.total)">
          <dt>已记录 Token</dt><dd>{{ count(breakdown.total) }}</dd>
        </div>
        <div v-if="known(breakdown.cost)">
          <dt>预估费用小计</dt><dd>{{ money(breakdown.cost) }}</dd>
        </div>
      </dl>
    </template>
    <GuideTurnTimeline v-else-if="live" :live="live" :trace="turn?.trace" />
    <p v-else class="analysis-empty" role="status">{{ emptyMessage }}</p>
    <slot />
  </details>
</template>

<script setup lang="ts">
  import GuideTurnTimeline from './GuideTurnTimeline.vue'
  import { computed } from 'vue'
  import type { LiveTurnClock } from './turnTimeline'
  import type { GuideAnalysisTurn } from './analysis'
  import {
    count,
    duration,
    known,
    money,
    speechPartNames,
    stages,
    statusNames,
    turnAnalysis,
    usageBreakdown
  } from './analysis'

  const props = defineProps<{ turn?: GuideAnalysisTurn; live?: LiveTurnClock; pending?: boolean }>()
  const detailStages = stages.filter(([key]) => key !== 'firstSound')
  const metrics = computed(() => turnAnalysis({ trace: props.turn?.trace ?? null }))
  const breakdown = computed(() => usageBreakdown(metrics.value))
  const speechRows = computed(() => {
    const text = metrics.value.answerTextParts ?? []
    const speech = metrics.value.synthesisParts ?? []
    // Text can be ready before synthesis starts. Only match measurements for the same part.
    const remaining = [...speech]
    const rows = text.map((part) => {
      const index = remaining.findIndex((item) => !item.discarded && item.kind === part.kind)
      const match = index < 0 ? undefined : remaining.splice(index, 1)[0]
      return {
        kind: part.kind,
        chars: part.chars ?? match?.textChars,
        textReadyMs: part.readyMs,
        synthesisMs: match?.durationMs,
        status: match?.status
      }
    })
    return rows.concat(
      remaining.map((part) => ({
        kind: part.kind,
        chars: part.textChars,
        textReadyMs: undefined,
        synthesisMs: part.durationMs,
        status: part.discarded ? '预合成未采用' : part.status
      }))
    )
  })
  const hasMetrics = computed(
    () =>
      !!props.turn?.trace?.steps?.some((s) => s.startedAt) ||
      !!metrics.value.stageRanges ||
      known(metrics.value.firstAnswerText) ||
      stages.some(([key]) => known(metrics.value[key])) ||
      speechRows.value.length > 0 ||
      known(breakdown.value.total) ||
      known(breakdown.value.cost)
  )
  function isApplicable(key: string) {
    const mode = props.turn?.trace?.inputMode
    if (key === 'recognition') return mode !== 'text' && mode !== 'narration'
    return mode !== 'narration' || !['understanding', 'answerTextGeneration'].includes(key)
  }
  const emptyMessage = computed(() => {
    if (props.pending || props.turn?.status === 'processing') return '等待本轮分析数据…'
    if (props.turn?.status === 'cancelled') return '本轮已取消，未记录耗时。'
    if (props.turn) return '此轮暂无分析数据。'
    return '提交提问或讲解稿后可查看本轮分析。'
  })
</script>

<style scoped>
  .turn-analysis {
    min-width: 0;
    font-size: 12px;
    font-variant-numeric: tabular-nums;
    color: var(--panel-text);
    border-top: 1px solid var(--panel-line);
  }

  summary {
    display: flex;
    gap: 8px;
    align-items: center;
    padding-top: 11px;
    list-style: none;
    cursor: pointer;
  }

  summary::-webkit-details-marker {
    display: none;
  }

  summary strong {
    font-size: 15px;
    font-weight: 650;
  }

  .turn-number {
    margin-inline-start: auto;
    font-size: 12px;
    color: var(--panel-muted);
  }

  .analysis-chevron {
    flex-shrink: 0;
    width: 6px;
    height: 6px;
    margin: -3px 3px 0 auto;
    border-right: 1.5px solid var(--panel-muted);
    border-bottom: 1.5px solid var(--panel-muted);
    transform: rotate(45deg);
  }

  .turn-number + .analysis-chevron {
    margin-inline-start: 2px;
  }

  details[open] .analysis-chevron {
    margin-top: 3px;
    transform: rotate(225deg);
  }

  dl,
  dd {
    margin: 0;
  }

  dt,
  .analysis-empty,
  thead th {
    font-weight: 400;
    color: var(--panel-muted);
  }

  .key-metrics {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
    margin-top: 10px;
  }

  .key-metrics > div {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 6px;
    align-items: baseline;
    padding: 8px 10px;
    background: var(--panel-accent-fill);
    border-radius: 7px;
  }

  .key-metrics dt {
    color: var(--panel-text);
  }

  .key-metrics dd {
    justify-self: end;
    font-size: 16px;
    font-weight: 650;
    color: var(--panel-accent);
  }

  .timings {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 7px 10px;
    padding: 9px 11px;
    margin-top: 8px;
    background: var(--panel-fill);
    border-radius: 7px;
  }

  .timings dd {
    margin-top: 1px;
    font-weight: 600;
  }

  .speech-parts {
    width: 100%;
    margin-top: 10px;
    text-align: right;
    table-layout: fixed;
    border-collapse: collapse;
  }

  caption {
    margin-bottom: 4px;
    font-size: 13px;
    font-weight: 600;
    text-align: start;
  }

  th,
  td {
    padding: 4px 3px;
    overflow-wrap: anywhere;
    border-bottom: 1px solid var(--panel-line);
  }

  th:first-child,
  td:first-child {
    text-align: start;
  }

  thead th {
    background: var(--panel-fill);
  }

  thead th:first-child {
    border-radius: 4px 0 0;
  }

  thead th:last-child {
    border-radius: 0 4px 0 0;
  }

  tbody th {
    font-weight: 500;
  }

  .part-status[data-status='completed'],
  .part-status[data-status='success'] {
    color: var(--el-color-success-dark-2, #327259);
  }

  .part-status[data-status='failed'] {
    color: var(--el-color-danger, #ad4038);
  }

  .usage,
  .usage div {
    display: flex;
    flex-wrap: wrap;
    gap: 3px 6px;
  }

  .usage {
    gap: 4px 15px;
    margin-top: 8px;
  }

  .usage dd {
    font-weight: 550;
  }

  .analysis-empty {
    margin: 8px 0 0;
  }

  .turn-analysis :deep(.analysis-link) {
    display: inline-flex;
    margin-top: 8px;
    color: var(--panel-accent);
    text-decoration: none;
  }

  .turn-analysis :deep(.analysis-link:hover) {
    text-decoration: underline;
  }
</style>
