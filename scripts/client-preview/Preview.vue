<script setup>
  import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
  import GuideConversationStage from '@guide-sdk/GuideConversationStage.vue'

  const guide = shallowRef(null)
  const turn = shallowRef(null)
  const notice = ref('')
  const mode = ref('voice')
  const locale = ref('zh-CN')
  const phase = ref('idle')
  const recording = ref(false)
  const transcript = ref('')
  const spoken = shallowRef()
  const level = ref(0)
  const scale = ref(1)
  const waiting = new Map()
  const feedbackPrefix = crypto.getRandomValues(new Uint32Array(2)).join('-')
  let feedbackSequence = 0
  const canvasStyle = computed(() => ({
    transform: 'translate(-50%, -50%) scale(' + scale.value + ')'
  }))
  const text = computed(() => turn.value?.reply || '')
  const answer = computed(() =>
    text.value ? [{ type: 'text', content: [{ text: text.value }] }] : []
  )
  function action(name, fields = {}) {
    parent.postMessage(
      { type: 'museum-guide-preview-action', action: name, ...fields },
      location.origin
    )
  }
  function request(name, fields = {}, timeout = 20000) {
    const requestId = feedbackPrefix + '-' + ++feedbackSequence
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        waiting.delete(requestId)
        reject(new Error('此次操作超时，请重试。'))
      }, timeout)
      waiting.set(requestId, (ok, message) => {
        clearTimeout(timer)
        if (ok) resolve()
        else reject(new Error(message || '操作未完成，请重试。'))
      })
      action(name, { ...fields, requestId, visitVersion: lastVisitVersion })
    })
  }
  const session = {
    feedback(turnId, text, comment) {
      return request('feedback', { turnId, text, comment })
    }
  }

  function resize() {
    scale.value = Math.min(innerWidth / 3840, innerHeight / 2160)
  }
  function receive(event) {
    if (event.origin !== location.origin || event.source !== parent) return
    const data = event.data
    if (
      data?.type === 'museum-guide-feedback-result' ||
      data?.type === 'museum-guide-action-result'
    ) {
      waiting.get(data.requestId)?.(data.ok === true, data.message)
      waiting.delete(data.requestId)
      return
    }
    if (data?.type === 'museum-guide-volume') {
      level.value = Number(data.level) || 0
      return
    }
    if (data?.type === 'museum-guide-readalong') {
      if (data.turnId === turn.value?.turnId) spoken.value = data.range
      return
    }
    if (data?.type !== 'museum-guide-preview' || !data.guide) return
    guide.value = data.guide
    mode.value = data.mode
    turn.value = data.turn
    spoken.value = data.spoken
    locale.value = data.replyLocale
    phase.value = data.phase
    recording.value = data.recording === true
    transcript.value = data.transcript || ''
    level.value = Number(data.volume) || 0
    notice.value = data.notice || ''
    lastVisitVersion = data.visitVersion
  }
  let lastVisitVersion
  onMounted(() => {
    resize()
    addEventListener('resize', resize)
    addEventListener('message', receive)
    parent.postMessage({ type: 'museum-guide-preview-ready' }, location.origin)
  })
  onBeforeUnmount(() => {
    removeEventListener('resize', resize)
    removeEventListener('message', receive)
    for (const resolve of waiting.values()) resolve(false)
    waiting.clear()
  })
</script>
<template>
  <main class="screen" :style="canvasStyle">
    <GuideConversationStage
      v-if="guide"
      :guide="guide"
      :turn-id="turn?.turnId"
      :guide-name="turn?.guideName"
      :question="turn?.question"
      :answer="answer"
      :text-interval-ms="turn?.instant ? 0 : undefined"
      :evidence="turn?.sources"
      :speech-language="locale"
      :spoken="spoken"
      :session="session"
      :notice="notice"
      :recording="recording"
      :transcript="transcript"
      :volume="level"
      :voice-mode="mode === 'voice'"
      :outputting="['asking', 'preparing', 'speech', 'playing'].includes(phase)"
      :speaking="phase === 'playing' || (phase === 'asking' && !!text)"
      @compose="(text) => action('compose', { text, visitVersion: lastVisitVersion })"
      @start="action('start')"
      @stop="
        (_duration, reason) => action(reason === 'pointercancel' ? 'cancel-recording' : 'stop')
      "
      @cancel="action('cancel')"
    />
  </main>
</template>
<style scoped>
  .screen {
    position: absolute;
    top: 50%;
    left: 50%;
    display: grid;
    place-items: center;
    width: 3840px;
    height: 2160px;
    overflow: hidden;
  }
</style>
