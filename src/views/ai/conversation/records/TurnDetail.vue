<template>
  <div class="turn-detail">
    <header class="turn-context">
      <ElAvatar class="guide-face" :size="44" :src="guideFace(record) || undefined" alt="">
        {{ record.guideName?.slice(0, 1) || '—' }}
      </ElAvatar>
      <div class="identity">
        <div class="guide-name">
          <strong>{{ record.guideName || uiText('数字人未记录') }}</strong>
          <span v-if="record.trace?.source === 'admin-debug'">{{ uiText('后台调试') }}</span>
          <span v-if="record.deviceNumber">{{ uiText('本机第 {0} 问', record.deviceNumber) }}</span>
          <span>{{ uiText('本次第 {0} 轮', record.number) }}</span>
        </div>
        <p class="location">
          <span
            ><ElIcon :aria-label="uiText('学校')"><School /></ElIcon
            >{{ record.schoolName || uiText('学校未记录') }}</span
          >
          <span
            ><ElIcon :aria-label="uiText('设备')"><Monitor /></ElIcon
            >{{ record.deviceCode || uiText('设备未记录') }}</span
          >
        </p>
        <p class="location session-info">
          <span v-if="resumeCode"
            >{{ uiText('续聊码') }} <code>{{ resumeCode }}</code></span
          >
          <span v-if="record.sessionId"
            >{{ uiText('会话 ID') }} <code>{{ record.sessionId }}</code></span
          >
        </p>
      </div>
      <div v-if="record.askedAt || record.sessionStartedAt" class="turn-time">
        <span>{{ record.askedAt ? uiText('提问时间') : uiText('会话开始时间') }}</span>
        <time :datetime="record.askedAt || record.sessionStartedAt">
          {{ formatDateTime(record.askedAt || record.sessionStartedAt, unknown) }}
        </time>
      </div>
    </header>
    <div v-if="citedSources.length" class="cited-sources">
      <p v-for="source in citedSources" :key="source">{{ uiText('引用来源：{0}', source) }}</p>
    </div>
    <ElTabs v-model="tab" :aria-label="uiText('问答详情视图')">
      <ElTabPane :label="uiText('本轮分析')" name="analysis" lazy
        ><TurnAnalysis :live="live" :record="record"
      /></ElTabPane>
      <ElTabPane :label="uiText('问答与引用')" name="answer">
        <details v-if="record.trace?.feedback?.length" class="visitor-feedback">
          <summary>{{ uiText('访客反馈（{0}）', record.trace.feedback.length) }}</summary>
          <article v-for="(entry, i) in record.trace.feedback" :key="i">
            <blockquote>{{ entry.text }}</blockquote
            ><p>{{ entry.comment }}</p>
            <small v-if="entry.at">{{ formatDateTime(entry.at, unknown) }}</small>
          </article>
        </details>
        <section :aria-label="uiText('原始问答')" class="messages">
          <article
            v-for="message in messages"
            :key="message.tone"
            :class="['message', message.tone]"
          >
            <h3>{{ message.label }}</h3>
            <p
              ><template v-for="(part, i) in message.parts" :key="i"
                ><ElPopover v-if="part.source" trigger="click" :width="260">
                  <template #reference>
                    <button type="button" class="inline-citation"
                      ><mark v-if="part.hit">{{ part.text }}</mark
                      ><template v-else>{{ part.text }}</template></button
                    >
                  </template>
                  <div v-for="source in part.source.split('\n\n')" :key="source">{{
                    uiText('引用来源：{0}', source)
                  }}</div> </ElPopover
                ><mark v-else-if="part.hit">{{ part.text }}</mark
                ><template v-else>{{ part.text }}</template></template
              ></p
            >
          </article>
          <article v-if="record.correctedAnswer" class="message correction">
            <h3>{{ uiText('更正后的回答') }}</h3>
            <p>{{ record.correctedAnswer }}</p>
          </article>
        </section>
        <div v-if="record.trace?.policy" class="policy-result">
          <strong>{{
            record.trace.policy.blocked ? uiText('已触发配置话术') : uiText('回答规则')
          }}</strong>
          <span>{{
            [
              record.trace.policy.event,
              record.trace.policy.stage,
              record.trace.policy.source,
              record.trace.policy.revision != null
                ? uiText('版本 ') + record.trace.policy.revision
                : ''
            ]
              .filter(Boolean)
              .join(' · ')
          }}</span>
        </div>
        <TurnEvidenceList :trace="record.trace" />
        <TurnMemory
          v-if="record.deviceNumber != null"
          :record="record"
          :can-browse="!!canBrowse"
          :example="!!example"
          @open-source="emit('open-source', $event)"
          @updated="emit('updated')"
          @deleted="emit('deleted')"
        />
      </ElTabPane>
      <ElTabPane :label="uiText('录音转写')" name="input">
        <section class="input-section" :aria-label="uiText('原始录音')">
          <h3>{{ uiText('原始录音') }}</h3>
          <dl class="audio-facts">
            <div
              ><dt>{{ uiText('输入方式') }}</dt
              ><dd>{{ inputMode }}</dd></div
            >
            <div v-if="record.trace?.language"
              ><dt>{{ uiText('输入语种') }}</dt
              ><dd>{{ record.trace.language }}</dd></div
            >
            <div v-if="audio?.format"
              ><dt>{{ uiText('格式') }}</dt
              ><dd>{{ audio.format }}</dd></div
            >
            <div v-if="audio?.durationMs != null"
              ><dt>{{ uiText('时长') }}</dt
              ><dd>{{ duration(audio.durationMs) }}</dd></div
            >
          </dl>
          <audio
            v-if="audioSource && tab === 'input'"
            :key="audioSource"
            controls
            preload="none"
            crossorigin="use-credentials"
            :aria-label="uiText('播放本轮原始录音')"
            :src="audioSource"
            @error="audioFailed = true"
            ref="inputPlayer"
            @play="replyPlayer?.pause()"
            @playing="audioFailed = false"
          />
          <p v-if="audioSource && audioFailed" class="audio-note" role="status">{{
            uiText('录音暂时无法播放。')
          }}</p>
          <p v-else-if="!audioSource" class="audio-note">{{
            audio?.url ? uiText('录音地址不可用。') : uiText('本轮未归档原始录音。')
          }}</p>
        </section>
        <section v-if="replySource" class="input-section" :aria-label="uiText('回答音频')">
          <h3>{{ uiText('回答音频') }}</h3>
          <audio
            v-if="tab === 'input'"
            ref="replyPlayer"
            controls
            preload="none"
            crossorigin="use-credentials"
            :aria-label="uiText('播放本轮回答音频')"
            :src="replySource"
            @play="inputPlayer?.pause()"
            @error="replyFailed = true"
            @playing="replyFailed = false"
          />
          <p v-if="replyFailed" role="status" class="audio-note">{{
            uiText('回答音频暂时无法播放。')
          }}</p>
        </section>
        <section class="input-section" :aria-label="uiText('识别与检索输入')">
          <h3>{{ uiText('识别与检索输入') }}</h3>
          <dl class="input-text">
            <div
              ><dt>{{ uiText('语音识别原文') }}</dt
              ><dd>{{ record.trace?.transcript || unknown }}</dd></div
            >
            <div
              ><dt>{{ uiText('整理后的问题') }}</dt
              ><dd>{{ record.trace?.normalizedQuestion || unknown }}</dd></div
            >
          </dl>
        </section>
      </ElTabPane>
      <ElTabPane :label="uiText('调用链路')" name="pipeline">
        <TurnPipeline :record="record" />
      </ElTabPane>
    </ElTabs>
  </div>
</template>

<script setup lang="ts">
  import { uiText } from '@/locales/labels'
  import type { LiveTurnClock } from '@/guide-sdk/turnTimeline'
  import { computed, ref } from 'vue'
  import { Monitor, School } from '@element-plus/icons-vue'
  import type { TurnDetailRecord, MemoryReference } from '@/api/conversation-records'
  import { formatDateTime } from '@/utils/date'
  import { guideFace } from './guide-face'
  import { citationLabel, citationSegments } from '@/guide-sdk/answer-citations'
  import TurnEvidenceList from './TurnEvidenceList.vue'
  import TurnPipeline from './TurnPipeline.vue'
  import TurnMemory from './TurnMemory.vue'
  import TurnAnalysis from './TurnAnalysis.vue'
  import { modeNames } from './analytics'

  const props = defineProps<{
    record: TurnDetailRecord
    live?: LiveTurnClock
    resumeCode?: string
    keyword?: string
    canBrowse?: boolean
    example?: boolean
    initialTab?: 'answer' | 'analysis'
  }>()
  const emit = defineEmits<{ 'open-source': [source: MemoryReference]; updated: []; deleted: [] }>()
  const tab = ref<string>(props.initialTab || 'analysis')
  const audioFailed = ref(false)
  const replyFailed = ref(false)
  const inputPlayer = ref<HTMLAudioElement>()
  const replyPlayer = ref<HTMLAudioElement>()
  const unknown = uiText('未记录')
  function duration(ms?: number) {
    if (ms == null || !Number.isFinite(ms) || ms < 0) return unknown
    if (ms < 1000) return uiText('{0} 毫秒', ms)
    return uiText('{0} 秒', Number((ms / 1000).toFixed(2)))
  }

  const citedSources = computed(() => [
    ...new Set(
      (props.record.trace?.evidence || [])
        .filter((item) => item.cited)
        .map(citationLabel)
        .filter(Boolean)
    )
  ])

  const messages = computed(() => {
    const term = props.keyword?.trim() || ''
    const pattern = term
      ? new RegExp('(' + term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'iu')
      : null
    return [
      { label: uiText('访客提问'), text: props.record.question, tone: 'question' },
      {
        label: uiText('数字人回答'),
        text:
          props.record.answer ||
          (props.record.status === 'processing'
            ? uiText('回答生成中')
            : props.record.status === 'failed'
              ? uiText('本轮回答中断')
              : ''),
        tone: 'answer'
      }
    ].map(({ label, text, tone }) => ({
      label,
      tone,
      parts: citationSegments(
        text || unknown,
        tone === 'answer' ? props.record.trace?.evidence : []
      ).flatMap((segment) =>
        (pattern ? segment.text.split(pattern) : [segment.text])
          .map((value, i) => ({
            text: value,
            hit: i % 2 === 1,
            source: segment.source
          }))
          .filter((part) => part.text)
      )
    }))
  })
  const inputMode = computed(() => {
    const mode = props.record.trace?.inputMode
    return mode ? uiText(modeNames[mode] || mode) : unknown
  })
  const audio = computed(() => props.record.trace?.audio)
  function archivedAudioUrl(raw: string | undefined, kind: 'audio' | 'reply-audio') {
    if (!raw) return undefined
    const path =
      '/conversation-records/records/' +
      encodeURIComponent(props.record.sessionId) +
      '/' +
      encodeURIComponent(props.record.id) +
      '/' +
      kind
    try {
      const api = new URL(import.meta.env.VITE_AUTH_API_URL || '/', window.location.origin)
      if (!['http:', 'https:'].includes(api.protocol) || api.username || api.password)
        return undefined
      const archived = new URL(raw, api.origin)
      if (
        archived.origin !== api.origin ||
        archived.pathname !== path ||
        archived.username ||
        archived.password
      )
        return undefined
      api.pathname = api.pathname.replace(/\/$/, '') + path
      api.search = archived.search
      if (props.keyword?.trim()) api.searchParams.set('keyword', props.keyword.trim())
      api.hash = ''
      return api.href
    } catch {
      return undefined
    }
  }
  const audioSource = computed(() => archivedAudioUrl(audio.value?.url, 'audio'))
  const replySource = computed(() =>
    archivedAudioUrl(props.record.trace?.replyAudio?.url, 'reply-audio')
  )
</script>

<style scoped>
  .turn-detail {
    min-width: 0;
    color: var(--el-text-color-primary);
    overflow-wrap: anywhere;
  }

  .policy-result {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
    padding: 10px 12px;
    margin: 12px 0;
    font-size: 12px;
    background: var(--el-fill-color-lighter);
    border-radius: 8px;
  }

  .turn-context {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    gap: 6px 12px;
    align-items: center;
    padding-block: 18px 12px;
  }

  .guide-face {
    color: var(--el-text-color-regular);
    background: var(--el-fill-color-light);
  }

  h3,
  p,
  dl,
  dd {
    margin: 0;
  }

  .guide-name,
  .location {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
  }

  .guide-name {
    gap: 4px 10px;
  }

  .guide-name strong {
    font-size: 16px;
    font-weight: 600;
  }

  .guide-name span,
  .turn-time span,
  .location,
  .audio-facts dt,
  .input-text dt {
    font-size: 12px;
    color: var(--el-text-color-regular);
  }

  .guide-name span {
    padding-inline-start: 10px;
    border-inline-start: 1px solid var(--el-border-color);
  }

  .location {
    gap: 3px 14px;
    margin-top: 4px;
  }

  .session-info code {
    overflow-wrap: anywhere;
    user-select: all;
  }

  .location .el-icon {
    margin-inline-end: 4px;
    vertical-align: -1px;
  }

  .turn-time {
    display: grid;
    gap: 3px;
    text-align: end;
  }

  .turn-time time {
    font-size: 13px;
    font-variant-numeric: tabular-nums;
  }

  .turn-detail :deep(.el-tabs__content) {
    overflow: visible;
  }

  .turn-detail :deep(.el-tabs__header) {
    margin-bottom: 20px;
  }

  .turn-detail :deep(.el-tabs__nav-wrap::after) {
    height: 1px;
    background: var(--el-border-color-lighter);
  }

  .messages {
    display: grid;
    gap: 14px;
    padding-bottom: 20px;
    margin-bottom: 20px;
    border-bottom: 1px solid var(--el-border-color-lighter);
  }

  .message h3 {
    margin-bottom: 4px;
    font-size: 12px;
    font-weight: 500;
    color: var(--el-text-color-regular);
  }

  .message p,
  .input-text dd {
    line-height: 1.65;
    white-space: pre-wrap;
  }

  .question p {
    font-size: 18px;
    font-weight: 600;
  }

  .answer {
    padding: 10px 14px;
    background: var(--el-fill-color-lighter);
    border-inline-start: 3px solid var(--el-color-primary-light-5);
    border-radius: 0 6px 6px 0;
  }

  .answer p,
  .input-text dd,
  .audio-facts dd {
    font-size: 14px;
  }

  .correction {
    padding: 10px 14px;
    background: var(--el-color-success-light-9);
    border-inline-start: 3px solid var(--el-color-success-light-5);
    border-radius: 0 6px 6px 0;
  }

  mark {
    color: inherit;
    background: var(--el-color-warning-light-7);
  }

  .input-section h3 {
    margin-bottom: 12px;
    font-size: 16px;
    font-weight: 600;
  }

  .input-section + .input-section {
    padding-top: 20px;
    margin-top: 20px;
    border-top: 1px solid var(--el-border-color-lighter);
  }

  .audio-facts {
    display: flex;
    flex-wrap: wrap;
    gap: 10px 24px;
    margin-bottom: 14px;
  }

  .audio-facts dd,
  .input-text dd {
    margin-top: 4px;
  }

  audio {
    display: block;
    width: 100%;
    max-width: 500px;
  }

  .audio-note {
    padding: 10px 14px;
    font-size: 13px;
    color: var(--el-text-color-regular);
    background: var(--el-fill-color-lighter);
    border-radius: 6px;
  }

  .input-text {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(220px, 100%), 1fr));
    gap: 14px 20px;
  }

  @media (width <= 520px) {
    .turn-context {
      grid-template-columns: auto minmax(0, 1fr);
      padding-block: 14px 8px;
    }

    .turn-time {
      display: flex;
      flex-wrap: wrap;
      grid-column: 2;
      gap: 2px 8px;
      align-items: baseline;
      text-align: start;
    }

    .turn-detail :deep(.el-tabs__item) {
      padding-inline: 12px;
    }
  }

  .cited-sources {
    margin-block: 10px;
    font-size: 13px;
    color: var(--el-text-color-regular);
  }

  .cited-sources p {
    margin: 3px 0;
  }

  .inline-citation {
    display: inline;
    padding: 0;
    font: inherit;
    color: inherit;
    text-decoration: underline;
    text-underline-offset: 3px;
    cursor: pointer;
    background: transparent;
    border: 0;
  }
</style>
