<template>
  <section
    :key="JSON.stringify([record.sessionId, record.id])"
    class="pipeline"
    :aria-label="uiText('调用链路')"
  >
    <header class="pipeline-heading">
      <h3>{{ uiText('处理步骤') }}</h3>
      <span v-if="record.trace?.retrievalMethod">{{ record.trace.retrievalMethod }}</span>
      <span
        >{{ uiText('总耗时') }} <strong>{{ duration(record.trace?.totalMs) }}</strong></span
      >
    </header>

    <ol v-if="steps.length" class="timeline">
      <li v-for="(step, index) in steps" :key="index" :data-status="step.status">
        <div class="stage-line">
          <h4>{{ uiText(step.stage || '阶段未记录') }}</h4>
          <span v-if="step.status" class="stage-status">{{
            statusNames[step.status] || step.status
          }}</span>
          <span v-if="step.durationMs != null" class="stage-time">{{
            duration(step.durationMs)
          }}</span>
        </div>
        <p v-if="step.model" class="stage-model"
          ><span>{{ uiText('模型') }}</span> {{ step.model }}</p
        >
        <p v-if="step.detail" class="stage-note">{{ step.detail }}</p>
        <details v-if="step.fields.length" class="stage-parameters">
          <summary :aria-label="uiText('{0}的调用参数', uiText(step.stage || '本步骤'))">{{
            uiText('调用参数')
          }}</summary>
          <dl class="fields">
            <div v-for="field in step.fields" :key="field.label">
              <dt>{{ uiText(field.label) }}</dt>
              <dd>{{ field.value }}</dd>
            </div>
          </dl>
        </details>
      </li>
    </ol>
    <p v-else class="empty">
      {{
        record.trace?.steps ? uiText('本轮未归档调用步骤。') : uiText('这条记录没有保存调用链路。')
      }}
    </p>

    <details class="run-parameters">
      <summary>{{ uiText('会话与请求信息') }}</summary>
      <dl class="fields">
        <div v-for="field in runFields" :key="field.label">
          <dt>{{ uiText(field.label) }}</dt>
          <dd>{{ field.value }}</dd>
        </div>
      </dl>
    </details>
  </section>
</template>

<script setup lang="ts">
  import { uiText } from '@/locales/labels'
  import { computed } from 'vue'
  import type { TurnDetailRecord } from '@/api/conversation-records'
  import { formatDateTime } from '@/utils/date'

  const props = defineProps<{ record: TurnDetailRecord }>()
  const unknown = uiText('未记录')
  const statusNames: Record<string, string> = {
    success: uiText('成功'),
    failed: uiText('失败'),
    partial: uiText('部分完成'),
    skipped: uiText('已跳过'),
    timeout: uiText('超时'),
    cancelled: uiText('已取消')
  }

  function duration(ms?: number) {
    if (ms == null || !Number.isFinite(ms) || ms < 0) return unknown
    return ms < 1000 ? uiText('{0} 毫秒', ms) : uiText('{0} 秒', Number((ms / 1000).toFixed(2)))
  }

  const steps = computed(() =>
    (props.record.trace?.steps || []).map((step) => ({
      ...step,
      fields: [
        { label: uiText('提供方'), value: step.provider },
        { label: uiText('模型版本'), value: step.version },
        { label: uiText('采样温度'), value: step.temperature },
        { label: uiText('输入 Token'), value: step.inputTokens },
        { label: uiText('输出 Token'), value: step.outputTokens },
        { label: uiText('结束原因'), value: step.finishReason },
        {
          label: uiText('开始时间'),
          value: step.startedAt && formatDateTime(step.startedAt, unknown)
        },
        { label: uiText('请求 ID'), value: step.requestId }
      ].filter(({ value }) => value != null && value !== '')
    }))
  )

  const runFields = computed(() => {
    const { record } = props
    return [
      { label: uiText('会话 ID'), value: record.sessionId },
      { label: uiText('问答 ID'), value: record.id },
      { label: uiText('请求 ID'), value: record.trace?.requestId || unknown },
      { label: uiText('会话开始时间'), value: formatDateTime(record.sessionStartedAt, unknown) },
      { label: uiText('问答轮次'), value: `第 ${record.number} 轮` },
      { label: uiText('提示词版本'), value: record.trace?.promptVersion || unknown },
      { label: uiText('上下文轮数'), value: record.trace?.contextRounds },
      { label: uiText('回复语种'), value: record.trace?.answerLanguage || unknown },
      { label: uiText('合成音色'), value: record.trace?.voice || unknown }
    ].filter(({ value }) => value != null)
  })
</script>

<style scoped>
  .pipeline {
    min-width: 0;
    color: var(--el-text-color-primary);
    overflow-wrap: anywhere;
  }

  h3,
  h4,
  p,
  ol,
  dl,
  dd {
    margin: 0;
  }

  .pipeline-heading,
  .stage-line {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 12px;
    align-items: baseline;
  }

  .pipeline-heading {
    justify-content: space-between;
    margin-bottom: 18px;
  }

  .pipeline-heading h3 {
    font-size: 16px;
    font-weight: 600;
  }

  .pipeline-heading span,
  .stage-time,
  dt,
  .stage-model span {
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }

  .pipeline-heading strong {
    margin-left: 4px;
    font-weight: 500;
    color: var(--el-text-color-primary);
  }

  .timeline {
    padding: 0;
    list-style: none;
  }

  .timeline li {
    --status-color: var(--el-text-color-secondary);

    position: relative;
    padding: 0 0 20px 23px;
  }

  .timeline li[data-status='success'] {
    --status-color: var(--el-color-success-dark-2);
  }

  .timeline li[data-status='failed'],
  .timeline li[data-status='timeout'] {
    --status-color: var(--el-color-danger-dark-2);
  }

  .timeline li:not(:last-child)::before {
    position: absolute;
    inset: 12px auto -8px 4px;
    width: 1px;
    content: '';
    background: var(--el-border-color);
  }

  .timeline li::after {
    position: absolute;
    top: 6px;
    left: 0;
    width: 9px;
    height: 9px;
    content: '';
    background: var(--status-color);
    border-radius: 50%;
  }

  .stage-line h4 {
    font-size: 14px;
    font-weight: 600;
    line-height: 22px;
  }

  .stage-status {
    font-size: 12px;
    color: var(--status-color);
  }

  .stage-time {
    margin-left: auto;
    font-variant-numeric: tabular-nums;
  }

  .stage-model,
  .stage-note,
  .empty {
    margin-top: 4px;
    font-size: 13px;
    line-height: 1.6;
    color: var(--el-text-color-regular);
    white-space: pre-wrap;
  }

  .stage-model span {
    margin-right: 4px;
  }

  summary {
    cursor: pointer;
  }

  summary:focus-visible {
    outline: 2px solid var(--el-color-primary);
    outline-offset: 2px;
  }

  .stage-parameters {
    margin-top: 5px;
  }

  .stage-parameters summary {
    width: fit-content;
    font-size: 12px;
    line-height: 22px;
    color: var(--el-text-color-regular);
  }

  .run-parameters {
    padding: 12px 14px;
    background: var(--el-fill-color-lighter);
    border-radius: 8px;
  }

  .run-parameters summary {
    font-size: 14px;
    font-weight: 500;
  }

  .fields {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 165px), 1fr));
    gap: 10px 18px;
    padding-top: 10px;
  }

  .fields dd {
    margin-top: 3px;
    font-size: 13px;
    line-height: 1.5;
    color: var(--el-text-color-regular);
    white-space: pre-wrap;
  }

  .empty {
    padding-bottom: 16px;
  }
</style>
