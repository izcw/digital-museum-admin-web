<script setup>
  import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
  import { useRecordedPerformance } from './recorded-performance'
  import MouthOverlay from './MouthOverlay.vue'
  import GuideConversationStage from '@guide-sdk/GuideConversationStage.vue'
  import GuideMotionPlayer from '@guide-sdk/GuideMotionPlayer.vue'

  const mediaBase = ref(location.origin + '/')
  function mediaUrl(path) {
    return new URL(path.slice(1), mediaBase.value).href
  }
  const audio = ref('')
  const guide = shallowRef(null)
  const compactIdle = ref(false)
  // Server uploads retain the SHA-256 of the exact clips used to build the mouth tracks.
  const registeredActions = new Map([
    ['3e96dc56330f25d18756e7665fbfe792a3be0c16a292f070f700bb9c3e0e66ea', 'a-yang-idle-01'],
    ['66914f05ab465bf5ccac8d0c3049003557aa60fa4ddb6823de002d12c29ed9a1', 'a-yang-explain-01']
  ])
  function actionUrl(src) {
    if (typeof src !== 'string') return src
    const hash = src.match(/\/guide-runtime\/assets\/([a-f0-9]{64})(?:[?#].*)?$/)?.[1]
    if (registeredActions.has(hash))
      src = new URL(
        '../digital-human/actions/' + registeredActions.get(hash) + '.webm',
        location.href
      ).href
    return src.replace(
      /(\/digital-human\/actions\/)(?:preview\/(?:compact\/)?)?(a-yang-(?:idle|explain)-01)\.(?:webm|mp4)$/,
      (_, dir, name) =>
        dir +
        'preview/' +
        (name === 'a-yang-idle-01' && compactIdle.value ? 'compact/' : '') +
        name +
        '.webm'
    )
  }
  const stageGuide = computed(() => {
    const g = guide.value
    if (!g) return
    // Only the current action playlist may supply a debug actor, including
    // when an older parent sends an avatar or a legacy standalone video.
    const motion = Object.fromEntries(
      Object.entries(g.motion || {}).map(([key, clips]) => [
        key,
        Array.isArray(clips)
          ? clips.filter(Boolean).map((src) => (g.id === 'zhi-jin' ? actionUrl(src) : src))
          : []
      ])
    )
    const video = motion.idle?.[0] || motion.speaking?.[0] || Object.values(motion).flat()[0]
    return { id: g.id, name: g.name, avatar: '', video, motion, motionPeaks: g.motionPeaks }
  })
  const mouth = shallowRef(null)
  const turn = shallowRef(null)
  const notice = ref('')
  const mode = ref('voice')
  const locale = ref('zh-CN')
  const phase = ref('idle')
  const recording = ref(false)
  const transcript = ref('')
  const speechMotion = ref('auto')
  const lipQuality = ref('balanced')
  const inspectMouth = ref(false)
  const comparisonLabels = shallowRef()
  const spoken = shallowRef()
  const performanceReplay = useRecordedPerformance(
    turn,
    mouth,
    spoken,
    notice,
    () => action('replay-start', { turnId: turn.value?.turnId }),
    () => ({ url: mediaUrl('/ai-debug/guides/zhi-jin/mouth/render'), language: locale.value }),
    actionUrl
  )
  const { replaySource, replayNextSource, playing: replaying } = performanceReplay
  const startingReplay = ref(false)
  const canReplay = computed(
    () =>
      guide.value?.id === 'zhi-jin' &&
      !!audio.value &&
      phase.value === 'idle' &&
      !recording.value &&
      !startingReplay.value &&
      !replaying.value
  )
  async function replay(selection) {
    if (!canReplay.value) return
    startingReplay.value = true
    try {
      await performanceReplay.play(audio.value, selection)
    } finally {
      startingReplay.value = false
    }
  }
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
    compactIdle.value = scale.value * devicePixelRatio * (1800 / 1920) <= 0.75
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
    if (data?.type === 'museum-replay-save') {
      void performanceReplay.save(data.turnId)
      return
    }
    if (data?.type === 'museum-guide-mouth-v1') {
      if (guide.value?.id === 'zhi-jin') performanceReplay.drive(data)
      return
    }
    if (data?.type === 'museum-guide-volume') {
      level.value = Number(data.level) || 0
      return
    }
    if (data?.type === 'museum-guide-readalong') {
      performanceReplay.capture('words', data)
      if (!replaying.value && data.turnId === turn.value?.turnId) spoken.value = data.range
      return
    }
    if (data?.type !== 'museum-guide-preview' || !data.guide) return
    mediaBase.value = data.mediaBase || location.origin + '/'
    guide.value = data.guide
    mode.value = data.mode
    performanceReplay.select(data.turn?.turnId)
    audio.value = data.audio
    if (data.recording && replaying.value) performanceReplay.stop()
    turn.value = data.turn
    if (!replaying.value) spoken.value = data.spoken
    locale.value = data.replyLocale
    speechMotion.value = data.speechMotion || 'auto'
    lipQuality.value = data.lipQuality || 'balanced'
    inspectMouth.value = data.inspectMouth === true
    comparisonLabels.value = data.comparisonLabels
    if (Number.isFinite(data.comparisonBottom))
      document.documentElement.style.setProperty(
        '--lip-comparison-bottom',
        data.comparisonBottom + 'px'
      )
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
    performanceReplay.stop()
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
      :guide="stageGuide"
      :turn-id="turn?.turnId"
      :guide-name="turn?.guideName"
      :question="turn?.question"
      :answer="answer"
      :text-interval-ms="turn?.instant ? 0 : undefined"
      :media-url="mediaUrl"
      :evidence="turn?.sources"
      :key-points="turn?.keyPoints"
      :speech-language="locale"
      :spoken="spoken"
      :recorded-replay="guide.id === 'zhi-jin'"
      :replay-ready="canReplay"
      @replay="replay"
      :session="session"
      :notice="notice"
      :recording="recording"
      :transcript="transcript"
      :volume="level"
      :voice-mode="mode === 'voice'"
      :outputting="['asking', 'preparing', 'speech', 'playing'].includes(phase)"
      :motion-plan="turn?.motionPlan"
      :speech-motion="speechMotion"
      :speaking="phase === 'playing' || replaying"
      @compose="(text) => action('compose', { text, visitVersion: lastVisitVersion })"
      @start="action('start')"
      @stop="
        (_duration, reason) => action(reason === 'pointercancel' ? 'cancel-recording' : 'stop')
      "
      @cancel="action('cancel')"
    >
      <template #figure="motionState">
        <GuideMotionPlayer
          v-if="stageGuide.video"
          :key="stageGuide.id"
          v-bind="motionState"
          :guide="stageGuide"
          :replay-source="replaySource"
          :replay-next-source="replayNextSource"
          :buffer-loops="guide.id === 'zhi-jin' && (phase === 'playing' || replaying)"
          :class="{ 'is-replaying': replaying }"
          @current="performanceReplay.setVideo"
        >
          <template #unavailable>
            <p class="action-notice" role="status">动作视频加载失败，请在「动作」中检查视频</p>
          </template>
        </GuideMotionPlayer>
        <p v-else-if="guide.motion" class="action-notice" role="status">
          请先在「动作」中添加视频
        </p>
      </template>
      <template v-if="guide.id === 'zhi-jin' && stageGuide.video" #mouth-overlay>
        <MouthOverlay
          :frame="mouth"
          :quality="lipQuality"
          :inspect="inspectMouth"
          :labels="comparisonLabels"
          :guide="stageGuide"
          :media-base="mediaBase"
        />
      </template>
    </GuideConversationStage>
  </main>
</template>
<style scoped>
  .screen :deep(.digital-human-stage),
  .screen :deep(.guide-motion-player) {
    container-type: size;
  }

  .screen :deep(video[src$='/actions/preview/a-yang-idle-01.webm']),
  .screen :deep(video[src$='/actions/preview/compact/a-yang-idle-01.webm']) {
    --pixel: min(100cqw / 1080, 100cqh / 1920);

    inset: auto;
    bottom: calc(92 * var(--pixel));
    left: calc(50% - 256 * var(--pixel));
    width: calc(496 * var(--pixel));
    height: calc(1680 * var(--pixel));
    object-fit: contain;
  }

  .screen :deep(video[src$='/actions/preview/a-yang-explain-01.webm']) {
    --pixel: min(100cqw / 720, 100cqh / 1280);

    inset: auto;
    bottom: calc(60 * var(--pixel));
    left: calc(50% - 200 * var(--pixel));
    width: calc(384 * var(--pixel));
    height: calc(1120 * var(--pixel));
    object-fit: contain;
  }

  /* In the 4K preview, a live backdrop blur rerasterizes the conversation panel on every action frame. */
  .screen :deep(.transcript-panel.glass-surface) {
    background-color: rgb(232 237 242 / 94%);
    backdrop-filter: none;
  }

  .action-notice {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    margin: 0;
    font-size: 34px;
    color: #4a555d;
  }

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
