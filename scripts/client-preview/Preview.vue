<script setup>
  import { computed, onMounted, onBeforeUnmount, ref } from 'vue'
  import VoiceControl from '@kiosk/features/digital-human/VoiceControl.vue'
  import TranscriptPanel from '@kiosk/features/digital-human/TranscriptPanel.vue'
  import { createConversationSession } from '@kiosk/features/digital-human/useConversationSession'
  import { useVoiceSession } from '@kiosk/features/digital-human/useVoiceSession'

  const guide = ref(null)
  const videoFailed = ref(false)
  const scale = ref(1)
  const canvasStyle = computed(() => ({
    transform: 'translate(-50%, -50%) scale(' + scale.value + ')'
  }))
  const voice = useVoiceSession()
  const session = createConversationSession()
  const { hasConversation, question, answer, answerTextIntervalMs, isAnswerOutputting } = session
  const { isRecording } = voice
  function resize() {
    scale.value = Math.min(innerWidth / 3840, innerHeight / 2160)
  }
  function receive(event) {
    if (
      event.origin !== location.origin ||
      event.source !== parent ||
      event.data?.type !== 'museum-guide-preview'
    )
      return
    guide.value = event.data.guide
    videoFailed.value = false
  }
  function start() {
    session.startInput()
    voice.startRecording()
  }
  function finish(duration) {
    const status = voice.stopRecording(duration)
    if (status) session.completeRecording(status)
  }
  onMounted(() => {
    resize()
    session.enterHome()
    addEventListener('resize', resize)
    addEventListener('message', receive)
    parent.postMessage({ type: 'museum-guide-preview-ready' }, location.origin)
  })
  onBeforeUnmount(() => {
    session.leaveHome()
    removeEventListener('resize', resize)
    removeEventListener('message', receive)
  })
</script>
<template>
  <main class="screen" :style="canvasStyle">
    <section v-if="guide" class="stage" aria-label="数字人展示区域">
      <TranscriptPanel
        v-if="hasConversation"
        :guide-name="guide.name"
        :question="question"
        :answer="answer"
        :text-interval-ms="answerTextIntervalMs"
        @answer-output-change="isAnswerOutputting = $event"
      />
      <video
        v-if="guide.video && !videoFailed"
        :src="guide.video"
        autoplay
        loop
        muted
        playsinline
        @error="videoFailed = true"
      />
      <img v-else :src="guide.avatar" :alt="guide.name" />
      <VoiceControl
        :is-recording="isRecording"
        :is-answer-outputting="isAnswerOutputting"
        @start="start"
        @stop="finish"
        @cancel-answer="session.cancelAnswer"
      />
    </section>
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

  .stage {
    position: relative;
    width: 1300px;
    height: 1800px;
  }

  .stage > img,
  .stage > video {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
    object-fit: contain;
    object-position: center bottom;
  }
</style>
