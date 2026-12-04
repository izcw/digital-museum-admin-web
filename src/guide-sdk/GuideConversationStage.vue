<script setup lang="ts">
  import { computed, nextTick, ref, shallowRef, watch } from 'vue'
  import type { TextSelectionAction } from '@kiosk/components/TextSelectionToolbar.vue'
  import { tr } from '@kiosk/services/ui-language'
  import TranscriptPanel from '@kiosk/features/digital-human/TranscriptPanel.vue'
  import VoiceControl from '@kiosk/features/digital-human/VoiceControl.vue'
  import GuideMotionPlayer from './GuideMotionPlayer.vue'
  import {
    citedAnswer,
    type StageConversation,
    type StageEvidence,
    type StageGuide
  } from './stage-conversation'
  import type { AnswerContentBlock, AnswerTextSegment } from '@kiosk/features/digital-human/types'
  import type { SpokenRange } from './speech-readalong'

  const props = withDefaults(
    defineProps<{
      guide?: StageGuide
      turnId?: string
      guideName?: string
      question?: string
      answer: AnswerContentBlock[]
      evidence?: StageEvidence[]
      speechLanguage?: string
      spoken?: SpokenRange
      textIntervalMs?: number
      session?: StageConversation
      recording: boolean
      outputting: boolean
      speaking: boolean
      transcript?: string
      transcriptIntervalMs?: number
      volume?: number
      voiceMode?: boolean
      notice?: string
    }>(),
    { voiceMode: true, textIntervalMs: 28, transcriptIntervalMs: 0 }
  )
  const emit = defineEmits<{
    start: []
    stop: [number, reason?: 'pointercancel']
    cancel: []
    compose: [text: string]
    outputChange: [boolean]
  }>()
  // The iframe receives fresh snapshots as text streams; only rebind decoders when media change.
  const motionKey = computed(() => {
    const guide = props.guide
    if (
      !guide ||
      (!guide.video && !Object.values(guide.motion || {}).some((group) => group?.length))
    )
      return ''
    return JSON.stringify([
      guide.id || guide.name,
      guide.video,
      guide.motion?.idle,
      guide.motion?.listening,
      guide.motion?.speaking
    ])
  })

  // Appending a new span leaves already visible text nodes and their highlights/selection intact.
  const rendered = shallowRef<AnswerContentBlock[]>([])
  let previous = ''
  let chunks: AnswerTextSegment[] = []
  let lastTurn: string | undefined
  const plain = computed(() => {
    const block = props.answer[0]
    return props.answer.length === 1 &&
      block?.type === 'text' &&
      block.content.every((s) => !s.marks?.length && !s.source)
      ? block.content.map((s) => s.text).join('')
      : undefined
  })
  watch(
    () => [props.turnId, props.question, plain.value, props.answer, props.evidence] as const,
    () => {
      const value = plain.value
      const cited = props.evidence?.some(
        (item) => item.cited && item.answerQuote && value?.includes(item.answerQuote)
      )
      if (value === undefined || cited) {
        rendered.value =
          value !== undefined && cited ? citedAnswer(value, props.evidence) : props.answer
        previous = ''
        chunks = []
      } else {
        if (lastTurn !== (props.turnId || props.question) || !value.startsWith(previous)) {
          chunks = []
          previous = ''
        }
        if (value.length > previous.length)
          chunks = [...chunks, { text: value.slice(previous.length) }]
        rendered.value = [{ type: 'text', content: chunks }]
        previous = value
      }
      lastTurn = props.turnId || props.question
    },
    { immediate: true }
  )

  const feedbackText = ref('')
  const feedbackComment = ref('')
  const feedbackStatus = ref('')
  const savingFeedback = ref(false)
  const commentInput = ref<HTMLTextAreaElement>()
  watch(
    () => props.turnId || props.question,
    () => {
      feedbackText.value = feedbackComment.value = feedbackStatus.value = ''
    }
  )
  async function selectionAction(action: TextSelectionAction, text: string) {
    if (action === 'follow-up') {
      emit('compose', tr('关于「{text}」，', { text: text.slice(0, 300) }))
    } else if (action === 'feedback') {
      feedbackText.value = text
      feedbackStatus.value = feedbackComment.value = ''
      await nextTick()
      commentInput.value?.focus()
    }
  }
  async function sendFeedback() {
    if (
      !props.turnId ||
      !props.session?.feedback ||
      !feedbackComment.value.trim() ||
      savingFeedback.value
    )
      return
    const turn = props.turnId
    savingFeedback.value = true
    try {
      await props.session.feedback(turn, feedbackText.value, feedbackComment.value.trim())
      if (turn !== props.turnId) return
      feedbackText.value = feedbackComment.value = ''
      feedbackStatus.value = tr('反馈已保存')
    } catch {
      if (turn === props.turnId) feedbackStatus.value = tr('反馈未能保存，请重试。')
    } finally {
      savingFeedback.value = false
    }
  }
</script>

<template>
  <section
    class="digital-human-stage"
    :aria-label="tr('数字人展示区域')"
    :style="
      volume === undefined
        ? undefined
        : { '--mic-scale': 0.12 + 0.88 * Math.max(0, Math.min(1, volume)) }
    "
    :class="{ 'has-mic-level': volume !== undefined }"
  >
    <TranscriptPanel
      v-if="question || rendered.length"
      :key="turnId || question"
      :guide-name="guideName || guide?.name || ''"
      :question="question || ''"
      :answer="rendered"
      :speech-language="speechLanguage"
      :spoken="spoken"
      :text-interval-ms="textIntervalMs"
      @answer-output-change="emit('outputChange', $event)"
      @selection-action="selectionAction"
    />
    <slot name="figure">
      <GuideMotionPlayer
        v-if="guide && motionKey"
        :key="motionKey"
        :guide="guide"
        :group="recording ? 'listening' : speaking ? 'speaking' : 'idle'"
      />
      <img
        v-else-if="guide?.avatar"
        class="selected-portrait"
        :src="guide.avatar"
        :alt="guide.name"
      />
      <p v-else class="guide-empty" role="status">{{ notice || tr('暂无可用数字人') }}</p>
    </slot>
    <VoiceControl
      v-if="voiceMode && (guide || $slots.figure)"
      :is-recording="recording"
      :is-answer-outputting="outputting"
      :transcript="transcript"
      :transcript-interval-ms="transcriptIntervalMs"
      @start="emit('start')"
      @stop="(ms, reason) => emit('stop', ms, reason)"
      @cancel-answer="emit('cancel')"
    />
    <p v-if="notice && (guide || $slots.figure)" role="status" class="stage-notice">{{ notice }}</p>
    <form
      v-if="feedbackText"
      class="selection-feedback glass-surface"
      @submit.prevent="sendFeedback"
    >
      <label
        >{{ tr('回答反馈')
        }}<textarea
          ref="commentInput"
          v-model="feedbackComment"
          maxlength="400"
          :placeholder="tr('请说明这段回答的问题')"
        />
      </label>
      <blockquote>{{ feedbackText }}</blockquote>
      <div>
        <button type="button" @click="feedbackText = feedbackStatus = ''">{{ tr('取消') }}</button>
        <button
          :disabled="savingFeedback || !session?.feedback || !turnId || !feedbackComment.trim()"
        >
          {{ tr('提交反馈') }}
        </button>
      </div>
      <p v-if="feedbackStatus" role="status">{{ feedbackStatus }}</p>
    </form>
    <p v-else-if="feedbackStatus" class="feedback-status" role="status">{{ feedbackStatus }}</p>
  </section>
</template>

<style scoped>
  .digital-human-stage {
    position: relative;
    width: 1300px;
    height: 1800px;
  }

  .selected-portrait {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
    object-fit: contain;
    object-position: center bottom;
  }

  .guide-empty {
    position: absolute;
    inset: 45% 0 auto;
    font-size: 38px;
    text-align: center;
  }

  .stage-notice {
    position: absolute;
    inset: auto 0 110px;
    z-index: 4;
    margin: 0;
    font-size: 32px;
    color: #384e5d;
    text-align: center;
  }

  .has-mic-level :deep(.voice-record-button.is-recording .recording-wave i) {
    transition: transform 65ms linear;
    transform: scaleY(var(--mic-scale));
    animation: none;
  }

  .selection-feedback,
  .feedback-status {
    position: absolute;
    top: 460px;
    left: -700px;
    z-index: 15;
    width: 870px;
    padding: 40px;
    font-size: 32px;
    background: #fff;
    border-radius: 24px;
  }

  .selection-feedback textarea {
    display: block;
    width: 100%;
    min-height: 130px;
    padding: 14px;
    margin-top: 18px;
    font: inherit;
    border: 1px solid #aebfc8;
    border-radius: 12px;
  }

  .selection-feedback blockquote {
    max-height: 5em;
    padding-left: 18px;
    margin: 20px 0;
    overflow: auto;
    font-size: 27px;
    border-left: 4px solid #aebfc8;
  }

  .selection-feedback div {
    display: flex;
    gap: 16px;
    justify-content: flex-end;
  }

  .selection-feedback button {
    padding: 12px 22px;
    cursor: pointer;
    border: 1px solid #ccd9e0;
    border-radius: 12px;
  }
</style>
