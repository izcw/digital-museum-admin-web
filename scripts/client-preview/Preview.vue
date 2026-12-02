<script setup>
  import { computed, onMounted, onBeforeUnmount, ref } from 'vue'
  import VoiceControl from '@kiosk/features/digital-human/VoiceControl.vue'
  import TranscriptPanel from '@kiosk/features/digital-human/TranscriptPanel.vue'
  import { createConversationSession } from '@kiosk/features/digital-human/useConversationSession'
  import { useVoiceSession } from '@kiosk/features/digital-human/useVoiceSession'
  import { PREVIEW_ANSWER, PREVIEW_QUESTION } from '@kiosk/features/digital-human/previewAnswer'

  const guide = ref(null)
  const mode = ref('voice')
  const turn = ref(null)
  const replyLocale = ref('zh-CN')
  const videoFailed = ref(false)
  const scale = ref(1)
  const canvasStyle = computed(() => ({
    transform: 'translate(-50%, -50%) scale(' + scale.value + ')'
  }))
  const voice = useVoiceSession()
  const session = createConversationSession()
  const { hasConversation, question, answer, answerTextIntervalMs, isAnswerOutputting } = session
  const { isRecording } = voice
  const samples = {
    'yue-HK': {
      introduction: (name) => `你好，我係${name}，等我帶你睇吓館藏背後嘅故事。`,
      suggestion: '你可以問我青銅爵有咩用途，或者點樣從外形認出佢。',
      jue: '青銅爵係古代嘅酒器。你睇吓佢下面嘅三隻腳，同埋前面伸出嚟嘅流口。古人可能用佢嚟溫酒、斟酒，亦會喺祭祀同宴會用到佢。',
      shortRecording: '錄音太短喇，請再試一次。'
    },
    'en-US': {
      introduction: (name) =>
        `Hello, I’m ${name}, your museum guide. Let’s explore the stories behind the exhibits.`,
      suggestion: 'You can ask me how to recognize a bronze jue or what it was used for.',
      jue: 'Look for the three legs and the long pouring spout. A bronze jue was a wine vessel used in ancient China. It may have been used to warm or pour wine during banquets and rituals.',
      shortRecording: 'The recording was too short. Please try again.'
    }
  }
  const sample = computed(() => samples[replyLocale.value])
  function textBlock(text) {
    return { type: 'text', content: [{ text }] }
  }
  const jueAnswer = computed(() =>
    sample.value
      ? [textBlock(sample.value.jue), ...PREVIEW_ANSWER.filter((block) => block.type !== 'text')]
      : PREVIEW_ANSWER
  )
  const voiceAnswer = computed(() => {
    if (!sample.value || !answer.value.length) return answer.value
    return question.value === PREVIEW_QUESTION
      ? jueAnswer.value
      : [textBlock(sample.value.shortRecording)]
  })
  const textAnswer = computed(() => {
    if (!turn.value) return []
    const { question, reply } = turn.value
    if (!reply && /爵|\bjue\b/i.test(question)) return jueAnswer.value
    const introduction = /你好|您好|你是谁|你係邊個|自我介[绍紹]|\b(hello|hi|who are you)\b/i.test(
      question
    )
    const text =
      reply ||
      (introduction
        ? (sample.value?.introduction(guide.value.name) ??
          `你好，我是${guide.value.name}，欢迎来到央博博物馆！你想先了解哪件展品？`)
        : (sample.value?.suggestion ?? '当前预览可以介绍青铜爵，例如它的用途、造型和纹饰。'))
    return [textBlock(text)]
  })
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
    const data = event.data
    if (mode.value !== data.mode) {
      session.startInput()
      session.cancelAnswer()
      hasConversation.value = false
      if (isRecording.value) voice.stopRecording()
    }
    if (guide.value?.video !== data.guide.video) videoFailed.value = false
    guide.value = data.guide
    mode.value = data.mode || 'voice'
    replyLocale.value = data.replyLocale || 'zh-CN'
    turn.value = mode.value === 'text' ? data.turn : null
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
        v-if="mode === 'voice' && hasConversation"
        :guide-name="guide.name"
        :question="question"
        :answer="voiceAnswer"
        :speech-language="replyLocale"
        :text-interval-ms="answerTextIntervalMs"
        @answer-output-change="isAnswerOutputting = $event"
      />
      <TranscriptPanel
        v-else-if="mode === 'text' && turn"
        :guide-name="guide.name"
        :question="turn.question"
        :answer="textAnswer"
        :speech-language="replyLocale"
        :text-interval-ms="0"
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
        v-if="mode === 'voice'"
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
