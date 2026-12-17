<template>
  <section class="debug-turn-detail" :aria-label="uiText('本轮问答详情')">
    <h3>{{ uiText('问答详情') }}</h3>
    <TurnDetail
      v-if="record"
      :key="record.id"
      :live="live"
      :record="record"
      :resume-code="resumeCode"
      :can-browse="canBrowse"
      @open-source="openSource"
    />
    <GuideTurnTimeline v-else-if="live" :live="live" :trace="{ analytics: liveMetrics }" />
    <template v-else>
      <p role="status">{{
        pending ? uiText('等待本轮问答数据…') : uiText('提交提问或讲解稿后可查看本轮分析。')
      }}</p>
    </template>
    <p v-if="archiveFailed" role="status"
      >{{ uiText('归档详情暂未取得。')
      }}<button type="button" @click="attempt++">{{ uiText('重新读取') }}</button></p
    >
  </section>
</template>

<script setup lang="ts">
  import { uiText } from '@/locales/labels'
  import GuideTurnTimeline from '@/guide-sdk/GuideTurnTimeline.vue'
  import type { TurnAnalytics } from '@/guide-sdk/analysis'
  import type { LiveTurnClock } from '@/guide-sdk/turnTimeline'
  import { computed, ref, shallowRef, watch } from 'vue'
  import { useRouter } from 'vue-router'
  import type { DebugTurn } from '@/api/guide-debug'
  import {
    getTurnRecord,
    type TurnDetailRecord,
    type MemoryReference
  } from '@/api/conversation-records'
  import TurnDetail from '../../conversation/records/TurnDetail.vue'

  const props = defineProps<{
    turn?: DebugTurn
    live?: LiveTurnClock
    liveMetrics?: TurnAnalytics
    resumeCode?: string
    pending: boolean
    canBrowse: boolean
  }>()
  const router = useRouter()
  const archived = shallowRef<TurnDetailRecord>()
  const archiveFailed = ref(false)
  const attempt = ref(0)
  watch(
    [
      () => props.turn?.turnId,
      () => props.turn?.sessionId,
      () => props.turn?.status,
      () => props.turn?.audioReady,
      () => props.canBrowse,
      attempt
    ],
    async ([id, session, status, , allowed], _, cleanup) => {
      archived.value = undefined
      archiveFailed.value = false
      if (!id || !session || !allowed || status === 'processing') return
      const controller = new AbortController()
      cleanup(() => controller.abort())
      try {
        const result = await getTurnRecord(session, id, undefined, controller.signal)
        if (!controller.signal.aborted && result?.id === id && result.sessionId === session)
          archived.value = result
      } catch {
        if (!controller.signal.aborted) archiveFailed.value = true
      }
    },
    { immediate: true }
  )

  const record = computed<TurnDetailRecord | undefined>(() => {
    const t = props.turn
    if (!t) return
    const saved = archived.value?.id === t.turnId && props.canBrowse ? archived.value : undefined
    const trace = {
      ...saved?.trace,
      ...t.trace,
      analytics: { ...saved?.trace?.analytics, ...t.trace?.analytics },
      audio: saved?.trace?.audio,
      replyAudio: saved?.trace?.replyAudio
    }
    return {
      id: t.turnId,
      sessionId: t.sessionId,
      askedAt: t.trace?.startedAt ?? null,
      sessionStartedAt: '',
      schoolName: '',
      deviceCode: '',
      guideId: t.guideId ?? null,
      guideName: t.guideName ?? '',
      number: t.number ?? 0,
      deviceNumber: t.deviceNumber,
      question: t.question,
      answer: t.answer,
      status: t.status,
      ...saved,
      canManage: false,
      trace
    }
  })
  function openSource(source: MemoryReference) {
    if (props.canBrowse && source.available && source.sessionId && source.id)
      void router.push({
        name: 'AiConversationRecords',
        query: { sessionId: source.sessionId, turnId: source.id, view: 'answer' }
      })
  }
</script>

<style scoped>
  h3 {
    margin: 0 0 8px;
    font-size: 15px;
  }

  .debug-turn-detail {
    min-width: 0;
    min-height: 0;
    overflow: visible;
  }

  .debug-turn-detail :deep(.turn-context) {
    grid-template-columns: auto minmax(0, 1fr);
    padding-top: 0;
  }

  .debug-turn-detail :deep(.turn-time) {
    grid-column: 2;
    text-align: start;
  }

  .debug-turn-detail :deep(.el-tabs__content) {
    overflow: visible;

    --timeline-axis-top: var(--el-tabs-header-height, 40px);
  }

  .debug-turn-detail :deep(.el-tabs__header) {
    position: sticky;
    top: -10px;
    z-index: 4;
    background: var(--el-bg-color, #fff);
  }

  .debug-turn-detail :deep(.el-tabs__item) {
    padding-inline: 8px;
    font-size: 13px;
  }

  .debug-turn-detail :deep(dl.kpis) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .debug-turn-detail :deep(.kpis > div) {
    min-width: 0;
    padding: 8px;
    overflow-wrap: anywhere;
  }

  .debug-turn-detail :deep(.charts) {
    grid-template-columns: 1fr;
  }

  .debug-turn-detail p {
    font-size: 13px;
    color: var(--panel-muted);
  }
</style>
