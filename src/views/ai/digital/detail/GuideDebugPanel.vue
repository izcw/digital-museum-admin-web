<template>
  <section ref="stage" class="preview-stage" :aria-label="uiText('数字人调试')">
    <iframe
      v-if="attempt && previewStatus !== 'failed'"
      :key="attempt"
      ref="frame"
      class="client-screen"
      :class="{ ready: previewStatus === 'ready' }"
      :src="previewUrl"
      :title="uiText('一体机数字人交互预览')"
      @error="previewStatus = 'failed'"
    />
    <div v-if="previewStatus !== 'ready'" class="preview-status" role="status">
      {{
        previewStatus === 'failed' ? uiText('一体机预览加载失败') : uiText('正在加载一体机预览…')
      }}
      <ElButton v-if="previewStatus === 'failed'" @click="loadPreview">{{
        uiText('重新加载预览')
      }}</ElButton>
    </div>
    <aside
      v-if="guideId === 'zhi-jin' && previewStatus === 'ready' && hasActions"
      ref="lipControls"
      class="lip-controls"
      aria-label="OpenLipSync"
    >
      <div class="lip-toolbar">
        <span class="lip-title" :data-state="driverState" :title="driverHint">
          OpenLipSync
          <b v-if="rendererVersion || driverVersion">v{{ rendererVersion || driverVersion }}</b>
        </span>
        <select
          v-if="motion?.speaking?.length && motion?.idle?.length"
          v-model="speechMotion"
          :aria-label="uiText('播报动作')"
        >
          <option value="auto">{{ uiText('自动动作') }}</option>
          <option value="speaking">{{ uiText('抬手讲解') }}</option>
          <option value="idle">{{ uiText('自然站立') }}</option>
        </select>
        <select v-model="lipQuality" :aria-label="uiText('口型合成方案')">
          <option value="basic">{{ uiText('唇部形变') }}</option>
          <option value="balanced">{{ uiText('素材融合') }}</option>
          <option value="detail">{{ uiText('精细渲染') }}</option>
        </select>
        <button type="button" :aria-pressed="inspectMouth" @click="inspectMouth = !inspectMouth">
          {{ uiText('嘴部对比') }}
        </button>
      </div>
      <dl class="lip-rates">
        <div :title="uiText('每秒成功绘制的合成画面数')">
          <dt>{{ uiText('绘制 FPS') }}</dt>
          <dd data-rate="render">{{ rates.render }}</dd>
        </div>
        <div :title="uiText('每秒绘制的不同口型采样帧数')">
          <dt>{{ uiText('口型采样 FPS') }}</dt>
          <dd data-rate="sample">{{ rates.sample }}</dd>
        </div>
        <div :title="uiText('从发起问答或重播到首次可见开口，包含等待时间')">
          <dt>{{ uiText('首次开口') }}</dt>
          <dd data-rate="first">{{ rates.first }}</dd>
        </div>
      </dl>
      <small
        v-if="driverVersion && rendererVersion && driverVersion !== rendererVersion"
        role="status"
        >{{
          uiText('渲染器 v{0} 与服务端驱动 v{1} 版本不一致', rendererVersion, driverVersion)
        }}</small
      >
      <small v-if="mouthError || rendererError || driverState === 'fallback'" role="status">{{
        uiText('口型提示 · {0}', uiText(rendererError || mouthError) || driverHint)
      }}</small>
    </aside>
    <GuideInteractionSettings
      edit-narration
      :visit-version="visitVersion"
      ref="settingsPanel"
      :state="settings"
      :style="{
        '--debug-scale': panelScale,
        '--debug-height': available.height.value / panelScale + 'px'
      }"
      @action="settingsAction"
    >
      <div v-if="(liveNotice && capture) || diagnostic" class="turn-status">
        <small v-if="liveNotice && capture">{{ liveNotice }}</small>
        <details v-if="diagnostic" class="diagnostic">
          <summary>{{ uiText('查看错误详情') }}</summary>
          <p>{{ diagnostic }}</p>
        </details>
      </div>
      <template #visitor>
        <GuideVisitControls
          :key="visitVersion"
          :resume-code="resumeCode"
          :can-resume="canResume"
          :disabled="locked"
          :lock="endVisit"
          :resume="restoreVisit"
        />
      </template>
      <audio
        v-if="audioUrl"
        ref="player"
        :src="audioUrl"
        :preload="audioUrl.startsWith('blob:') ? 'auto' : 'none'"
        controls
        class="reply-player"
        :aria-label="uiText('回答语音')"
        @canplay="readyAudio"
        @playing="playing"
        @waiting="pauseAudio()"
        @pause="pauseAudio()"
        @ended="audioEnded"
        @error="playbackError"
      />
      <template #turn-detail>
        <DebugTurnDetail
          :live-metrics="liveMetrics"
          :live="liveClock"
          :resume-code="current?.sessionId === sessionId ? resumeCode : undefined"
          :turn="current"
          :can-browse="canViewRecords"
          :pending="locked"
        />
      </template>
    </GuideInteractionSettings>
    <p
      v-if="mode === 'voice' && (localError || microphoneHint)"
      class="collapsed-mic-status"
      role="status"
      >{{ localError || microphoneHint }}</p
    >
  </section>
</template>

<script setup lang="ts">
  import { uiText } from '@/locales/labels'
  import { useResizeObserver } from '@vueuse/core'
  import { apiServerRequest } from '@/api/auth'
  import { cachedDebugSpeechUrl } from '@/api/guide-debug'
  import { useAyangMouth } from './use-ayang-mouth'
  import { debugVisitScope } from './debug-visit-directory'
  import { noteCaption, type LiveTurnClock } from '@/guide-sdk/turnTimeline'
  import DebugTurnDetail from './DebugTurnDetail.vue'
  import GuideInteractionSettings from '@/guide-sdk/GuideInteractionSettings.vue'
  import type { GuideSettingsAction, GuideSettingsState } from '@/guide-sdk/settings'
  import { sendGuideFeedback } from '@/api/guide-debug'
  import GuideVisitControls from '@/guide-sdk/GuideVisitControls.vue'
  import { useElementSize, useEventListener, useStorage } from '@vueuse/core'
  import { useUserStore } from '@/store/modules/user'
  import type { DebugMode, DebugTurn } from '@/api/guide-debug'
  import { aiState } from '../../shared/ai-store'
  import {
    guideConfiguration,
    guideReplyLanguages,
    guideVoiceBindings,
    sceneState
  } from '../../shared/scene-store'
  import { accessActionGroups, actionPeaks, actionPlaylist, actionVideoUrl } from './action-groups'
  import { type DebugErrorScript, resolveDebugFailure } from './debug-failure-message'
  import { useDebugDialogue } from './use-debug-dialogue'
  import { captureDebugVoice, recognitionCopy, validatedRecording } from './debug-recording'
  import { openDebugAsr } from './debug-live-asr'

  const props = defineProps<{ guideId: string }>()
  const lipQuality = ref<'basic' | 'balanced' | 'detail'>('balanced')
  const rendererError = ref('')
  const rendererVersion = ref('')
  const emptyRates = () => ({ render: '—', sample: '—', first: '—' })
  const rates = ref(emptyRates())
  const fps = (n: number) => (Number.isFinite(n) && n >= 0 ? n.toFixed(1) : '—')
  const openingTime = (ms: number) =>
    !Number.isFinite(ms) || ms < 0
      ? '—'
      : ms < 1000
        ? Math.round(ms) + ' ms'
        : (ms / 1000).toFixed(2) + ' s'
  const inspectMouth = ref(false)
  const comparisonLabels = computed(() => [
    uiText('原动作'),
    uiText('合成预览'),
    uiText('口型同帧对比')
  ])
  const frame = ref<HTMLIFrameElement>()
  const lipControls = ref<HTMLElement>()
  const comparisonBottom = ref(128)
  useResizeObserver([lipControls, frame], () => {
    if (!lipControls.value || !frame.value) return
    comparisonBottom.value =
      Math.ceil(
        frame.value.getBoundingClientRect().bottom - lipControls.value.getBoundingClientRect().top
      ) + 8
  })
  const {
    animation: mouth,
    error: mouthError,
    preheat,
    state: driverState,
    driverVersion,
    painted,
    sync: syncMouth
  } = useAyangMouth(
    (message) => {
      if (props.guideId !== 'zhi-jin') return
      frame.value?.contentWindow?.postMessage(
        {
          type: 'museum-guide-mouth-v1',
          ...message,
          clock: recordingClock(),
          startedAt: speechStartedAt(),
          turnId: displayTurn.value?.turnId
        },
        location.origin
      )
    },
    (key, at) => noteMouth(key, at),
    () => playbackLocale.value
  )
  const driverHint = computed(() =>
    uiText(
      driverState.value === 'ready'
        ? '三维口型驱动已就绪'
        : driverState.value === 'warming'
          ? '正在准备三维口型驱动'
          : '口型服务暂不可用，播放时将尝试从音频估算开口'
    )
  )
  const user = useUserStore()
  const router = useRouter()
  const canViewRecords = computed(() => {
    if (!router.hasRoute('AiConversationRecords')) return false
    const access = router.resolve({ name: 'AiConversationRecords' }).meta.conversationAccess
    return Array.isArray(access) && access.includes('sessions')
  })
  const visitKey = () => debugVisitScope(user.info.userId ?? user.info.userName, user.info.schoolId)
  const {
    sessionId,
    resumeCode,
    noteMouth,
    liveMetrics,
    recordingClock,
    speechStartedAt,
    canResume,
    visitVersion,
    turns,
    current,
    error,
    phase,
    busy,
    player,
    audioUrl,
    spoken,
    pendingQuestion,
    motionPlan,
    streamingAnswer,
    streaming,
    streamingId,
    canRetry,
    restore,
    newVisitor,
    lockVisitor,
    resumeVisitor,
    nextTurn,
    submit,
    retry,
    selectTurn,
    speak,
    cancel,
    readyAudio,
    playing,
    pauseAudio,
    playbackError,
    reset
  } = useDebugDialogue(visitKey, props.guideId === 'zhi-jin' ? mouth : undefined)
  const stage = ref<HTMLElement>()
  const settingsPanel = ref<InstanceType<typeof GuideInteractionSettings>>()
  const controls = computed<HTMLDetailsElement | undefined>(() => settingsPanel.value?.$el)
  const available = useElementSize(stage)
  const panel = useElementSize(controls, undefined, { box: 'border-box' })
  const questionCard = useElementSize(
    computed(() => controls.value?.querySelector<HTMLElement>('.question-settings')),
    undefined,
    { box: 'border-box' }
  )
  const panelScale = computed(() => {
    const { width, height } = available
    if (!width.value || !height.value) return 1
    // The stage content box already excludes the equal top and bottom insets.
    const sideBySide = width.value <= 840
    const minimumHeight = 80 + questionCard.height.value + (sideBySide ? 0 : 200)
    return Math.min(1, width.value / (panel.width.value || 1), height.value / minimumHeight)
  })
  const mode = ref<DebugMode>('voice')
  const guide = computed(() => sceneState.identities.find((item) => item.id === props.guideId))
  const config = computed(() => guideConfiguration(props.guideId))
  const scene = computed(
    () => config.value.scenes.find((s) => s.id === 'home') ?? config.value.scenes[0]
  )
  const replyLanguage = ref(
    guideReplyLanguages.find((lang) => lang.value === config.value.speech?.language)?.value ??
      'Chinese'
  )
  const replyLocale = computed(
    () => guideReplyLanguages.find((lang) => lang.value === replyLanguage.value)!.locale
  )
  // A resumed recording keeps the original pronunciation even if the operator
  // has since selected a different language for the next question.
  const playbackLocale = computed(() => {
    const trace = current.value?.trace
    const saved = trace?.answerLanguage || trace?.language
    return (
      guideReplyLanguages.find((item) => item.locale === saved || item.value === saved)?.locale ??
      replyLocale.value
    )
  })
  const errorScripts = shallowRef<DebugErrorScript[]>([])
  let scriptRequest = 0
  async function loadErrorScripts() {
    const request = ++scriptRequest
    try {
      const { data } = await apiServerRequest.get<DebugErrorScript[]>(
        '/dialogue-policy/debug-error-scripts'
      )
      if (request === scriptRequest && Array.isArray(data)) errorScripts.value = data
    } catch {
      // The built-in error messages also work while the configuration service is offline.
    }
  }
  watch(
    visitKey,
    () => {
      errorScripts.value = []
      void loadErrorScripts()
    },
    { immediate: true }
  )
  useEventListener(window, 'focus', loadErrorScripts)
  useEventListener(window, 'dialogue-scripts-saved', loadErrorScripts)
  function debugFailureHint(message?: string | null) {
    return resolveDebugFailure(message, errorScripts.value, props.guideId, replyLocale.value)
  }
  function debugTurnFailure(turn?: DebugTurn | null) {
    return debugFailureHint(turn?.errorMessage) || turn?.userMessage || turn?.errorMessage
  }
  const replyVoice = computed(() => guideVoiceBindings(config.value.speech)[replyLanguage.value])
  const speechModel = computed(() =>
    aiState.models.find(
      (m) => m.id === config.value.speech?.modelId && m.purpose === 'tts' && m.status === 'enabled'
    )
  )
  const speechAccess = computed(() =>
    speechModel.value?.credentialToken
      ? {
          speechEndpoint: speechModel.value.baseUrl,
          speechCredential: speechModel.value.credentialToken
        }
      : {}
  )
  const capture = shallowRef<ReturnType<typeof captureDebugVoice>>(),
    recording = ref(false)
  const liveClock = ref<LiveTurnClock>()
  function freezeClock() {
    if (liveClock.value && liveClock.value.finished === undefined)
      liveClock.value.finished = performance.now()
  }
  watch([phase, streaming, capture], () => {
    if (!capture.value && !streaming.value && phase.value === 'idle') freezeClock()
  })
  const finalizingVoice = ref(false),
    liveText = ref(''),
    liveNotice = ref(''),
    volume = ref(0)
  let live: ReturnType<typeof openDebugAsr> | undefined
  const microphoneId = useStorage('museum-guide-debug-microphone', '')
  const microphoneLabel = ref('')
  let releasedWhileOpening = false
  const microphoneHint = ref('')
  const recordingStatus = computed(() =>
    finalizingVoice.value
      ? uiText('正在确认转写…')
      : recording.value
        ? uiText('正在聆听…')
        : uiText('正在打开麦克风…')
  )
  const localError = ref('')
  const locked = computed(() => !visitKey() || busy.value || !!capture.value)
  const failedTurn = computed(() =>
    current.value?.status === 'failed' ? current.value : undefined
  )
  function questionLabel(text?: string) {
    return text && text !== '等待语音转写' ? text : uiText('录音提问')
  }
  const recognitionError = computed(() =>
    failedTurn.value?.question === '等待语音转写' ||
    /转写|语音识别|ASR/.test(failedTurn.value?.errorMessage || '')
      ? failedTurn.value?.errorMessage
      : ''
  )
  const previousAsrFailure = computed(() =>
    !canRetry.value && /^调试语音识别模型尚未配置[。.]?$/.test(recognitionError.value || '')
      ? uiText('上次录音未能转写，可以使用当前的模型重新录制。')
      : ''
  )
  const visibleError = computed(
    () =>
      !capture.value &&
      (debugFailureHint(localError.value) ||
        localError.value ||
        previousAsrFailure.value ||
        debugFailureHint(recognitionError.value) ||
        recognitionError.value ||
        debugFailureHint(error.value) ||
        (error.value === failedTurn.value?.errorMessage
          ? debugTurnFailure(failedTurn.value)
          : error.value) ||
        debugFailureHint(current.value?.speechError) ||
        current.value?.speechError ||
        debugTurnFailure(failedTurn.value))
  )
  const diagnostic = computed(() => {
    const turn = failedTurn.value
    if (!capture.value && previousAsrFailure.value) return turn?.errorMessage
    return !capture.value &&
      !recognitionError.value &&
      turn?.userMessage &&
      turn.errorMessage !== turn.userMessage
      ? turn.errorMessage
      : undefined
  })
  const statusText = computed(
    () =>
      ({
        restoring: uiText('正在恢复对话…'),
        preparing: uiText('正在准备知识资料…'),
        asking: uiText('正在处理提问…'),
        speech: uiText('正在合成语音…'),
        playing: uiText('正在播放回答'),
        idle: ''
      })[phase.value]
  )
  const displayTurn = computed(() => {
    if (capture.value)
      return finalizingVoice.value && liveText.value
        ? { question: liveText.value, reply: uiText('正在确认转写…'), instant: true }
        : undefined
    if (
      (!current.value ||
        (current.value.turnId === streamingId.value && current.value.status === 'processing')) &&
      (streaming.value || phase.value === 'preparing' || phase.value === 'asking')
    )
      return {
        turnId: streamingId.value,
        question: questionLabel(
          pendingQuestion.value || current.value?.question || uiText('录音提问')
        ),
        motionPlan: motionPlan.value,
        reply: streamingAnswer.value
      }
    if (current.value)
      return {
        turnId: current.value.turnId,
        instant: !current.value.answer || current.value.turnId !== streamingId.value,
        motionPlan: current.value.trace?.motionPlan,
        sources: current.value.trace?.evidence,
        keyPoints: current.value.trace?.keyPoints,
        question: questionLabel(current.value.question),
        guideName: current.value.guideName,
        reply:
          current.value.answer ||
          previousAsrFailure.value ||
          debugFailureHint(recognitionError.value) ||
          recognitionError.value ||
          debugTurnFailure(current.value) ||
          ''
      }
    return undefined
  })
  const brain = computed(() =>
    aiState.models.find(
      (m) => m.id === scene.value?.modelId && m.purpose === 'chat' && m.status === 'enabled'
    )
  )
  const chatAccess = computed(() => ({
    chatModel: brain.value?.model,
    chatEndpoint: brain.value?.credentialToken ? brain.value.baseUrl : undefined,
    chatCredential: brain.value?.credentialToken
  }))
  function send(
    kind: DebugMode,
    text: string,
    file?: File,
    duration?: number,
    voice?: { turnId: string; caption: string; releasedAt?: number; receipt?: string },
    narrationCues?: import('@/guide-sdk/settings').NarrationCue[]
  ) {
    const character = guide.value
    if (!character || busy.value) return
    if (!voice) liveClock.value = undefined
    localError.value = ''
    const parameters = {
      mode: kind,
      narrationCues,
      guideId: character.id,
      guideName: character.name,
      ruleIds: scene.value?.promptId ? [String(scene.value.promptId)] : [],
      phraseIds: [
        ...new Set(
          Object.values(scene.value?.scripts || {})
            .filter(Boolean)
            .map(String)
        )
      ],
      persona: character.role,
      language: replyLocale.value,
      text: text || undefined,
      durationMs: duration,
      voiceId: replyVoice.value?.voiceId,
      speechModel: speechModel.value?.model,
      ...chatAccess.value,
      liveAsrReceipt: voice?.receipt,
      rate: character.rate,
      pitch: config.value.speech?.pitch,
      volume: config.value.speech?.volume
    }
    let recognitionFile: File | undefined
    return submit({
      text: voice?.caption || text,
      turnId: voice?.turnId,
      releasedAt: voice?.releasedAt,
      file,
      recognitionAudio: () => recognitionFile,
      speech: { ...speechAccess.value },
      build: async (sessionId, turnId, signal) => {
        if (kind === 'upload' && file && !recognitionFile)
          recognitionFile = await recognitionCopy(file)
        signal.throwIfAborted()
        return { ...parameters, sessionId, turnId }
      }
    })
  }
  const settings = computed<GuideSettingsState>(() => ({
    mode: mode.value,
    analysisTurn: current.value,
    language: replyLocale.value,
    voiceGender: replyVoice.value?.gender,
    voiceAge: replyVoice.value?.age,
    voiceName: replyVoice.value?.voiceName,
    microphoneId: microphoneId.value,
    microphoneLabel: microphoneLabel.value,
    level: volume.value,
    busy: locked.value,
    recording: !!capture.value && !finalizingVoice.value,
    transcript:
      capture.value || microphoneHint.value
        ? liveText.value || microphoneHint.value || recordingStatus.value
        : '',
    status: statusText.value,
    error: visibleError.value || undefined,
    turns: [...turns.value].reverse().map((t) => ({
      id: t.turnId,
      label: uiText('第 ') + (t.number ?? '—') + uiText(' 轮 · ') + questionLabel(t.question)
    })),
    turnId: current.value?.turnId,
    canCancel: phase.value === 'speech' || phase.value === 'playing',
    canRetry:
      !!(error.value || current.value?.status === 'failed') &&
      current.value?.status !== 'completed',
    retryLabel: previousAsrFailure.value
      ? uiText('重新录制')
      : canRetry.value
        ? uiText('重试本轮')
        : uiText('刷新记录'),
    canReplay:
      current.value?.status === 'completed' &&
      phase.value !== 'speech' &&
      (!audioUrl.value || !!current.value.speechError),
    replayLabel: current.value?.speechError ? uiText('重新合成') : uiText('播放回答')
  }))
  function settingsAction(action: GuideSettingsAction) {
    switch (action.type) {
      case 'mode':
        mode.value = action.value
        break
      case 'language':
        replyLanguage.value =
          guideReplyLanguages.find((l) => l.locale === action.value)?.value ?? 'Chinese'
        break
      case 'microphone':
        microphoneId.value = action.value
        break
      case 'submit':
        void send(action.mode, action.value, undefined, undefined, undefined, action.cues)
        break
      case 'upload':
        try {
          void send('upload', '', validatedRecording(action.file), action.durationMs)
        } catch (e) {
          localError.value = e instanceof Error ? e.message : uiText('录音文件无效。')
        }
        break
      case 'record':
        toggleRecording()
        break
      case 'cancel':
        stopCurrent()
        break
      case 'new':
        newSession()
        break
      case 'select':
        viewSavedTurn(action.value)
        break
      case 'retry':
        void repeatFailedTurn()
        break
      case 'replay':
        void speak(speechAccess.value)
        break
    }
  }
  function releaseCapture() {
    live?.cancel()
    live = undefined
    capture.value?.cancel()
    capture.value = undefined
    recording.value = false
    finalizingVoice.value = false
    volume.value = 0
    liveText.value = ''
    liveNotice.value = ''
    microphoneHint.value = ''
    releasedWhileOpening = false
  }
  function startRecording() {
    if (mode.value !== 'voice' || locked.value) return
    reset()
    liveClock.value = { started: performance.now() }
    current.value = undefined
    localError.value = ''
    liveText.value = ''
    liveNotice.value = ''
    microphoneHint.value = uiText('正在启动麦克风，如浏览器询问，请允许录音。')
    releasedWhileOpening = false
    const request = { ...nextTurn(), ...chatAccess.value }
    let connected = false
    microphoneLabel.value = ''
    const operation = captureDebugVoice({
      deviceId: microphoneId.value,
      onInput(label) {
        if (capture.value === operation) microphoneLabel.value = label
      },
      onLevel(level) {
        volume.value = level
      },
      onSamples(samples) {
        if (capture.value !== operation) return
        if (!connected) {
          connected = true
          try {
            if (liveClock.value) liveClock.value.asrStart = performance.now()
            live = openDebugAsr(
              request,
              (text) => {
                if (capture.value === operation) {
                  noteCaption(liveClock.value, liveText.value, text)
                  liveText.value = text
                }
              },
              (reason) => {
                if (capture.value === operation && liveClock.value)
                  liveClock.value.asrEnd = performance.now()
                if (capture.value === operation)
                  liveNotice.value = reason + uiText('。停止后将使用录音转写。')
              }
            )
          } catch {
            liveNotice.value = uiText('实时转写无法连接。停止后将使用录音转写。')
          }
        }
        live?.write(samples)
      },
      async onFinish(file, duration, releasedAt) {
        if (capture.value !== operation) return
        if (liveClock.value) liveClock.value.released = releasedAt
        recording.value = false
        finalizingVoice.value = true
        const result = await live?.finish()
        if (capture.value !== operation) return
        if (liveClock.value) liveClock.value.asrEnd ??= performance.now()
        const caption = result?.text || liveText.value
        releaseCapture()
        void send('voice', '', file, duration, {
          turnId: request.turnId,
          caption,
          releasedAt,
          receipt: result?.receipt
        })
      },
      onError(message) {
        if (capture.value !== operation) return
        releaseCapture()
        localError.value = message
      }
    })
    capture.value = operation
    void operation.ready.then(() => {
      if (capture.value !== operation) return
      if (releasedWhileOpening) {
        releaseCapture()
        microphoneHint.value = uiText('麦克风已就绪，请再次按住说话，或轻点舞台麦克风录音。')
        return
      }
      microphoneHint.value = ''
      if (liveClock.value) liveClock.value.micReady = performance.now()
      recording.value = true
    })
  }
  function toggleRecording() {
    if (!capture.value) startRecording()
    else if (recording.value) finishRecording()
    else if (!finalizingVoice.value) releaseCapture()
  }
  function finishRecording() {
    if (!capture.value || finalizingVoice.value) return
    if (recording.value) {
      if (liveClock.value && liveClock.value.released === undefined)
        liveClock.value.released = performance.now()
      capture.value?.stop()
    } else {
      releasedWhileOpening = true
      microphoneHint.value = uiText('已松开语音键，等待麦克风就绪。')
    }
  }
  function viewSavedTurn(id: string) {
    localError.value = microphoneHint.value = ''
    liveClock.value = undefined
    selectTurn(id)
  }
  async function repeatFailedTurn() {
    liveClock.value = undefined
    if (!previousAsrFailure.value) return retry()
    mode.value = 'voice'
    await nextTick()
    startRecording()
  }
  function stopCurrent() {
    releaseCapture()
    void cancel()
  }
  function clearDrafts() {
    liveClock.value = undefined
    releaseCapture()
    localError.value = ''
  }
  function newSession() {
    clearDrafts()
    newVisitor()
  }
  function endVisit() {
    clearDrafts()
    lockVisitor()
  }
  async function restoreVisit(code: string) {
    await resumeVisitor(code)
    clearDrafts()
  }
  const previewUrl = import.meta.env.BASE_URL + 'client-preview/index.html?driver=openlipsync-3'
  const previewStatus = ref<'loading' | 'ready' | 'failed'>('loading'),
    attempt = ref(0)
  let readyTimer: number | undefined
  const motion = shallowRef<Awaited<ReturnType<typeof actionPlaylist>>>()
  const hasActions = computed(
    () => motion.value && Object.values(motion.value).some((urls) => urls.length)
  )
  // The expanded inspector can cover the whole video on a small stage. Fold
  // once when entering a compact preview, leaving the toggle usable at all times.
  const compactPreview = computed(
    () =>
      props.guideId === 'zhi-jin' &&
      hasActions.value &&
      available.width.value > 0 &&
      available.width.value < 1040
  )
  watch(
    [compactPreview, inspectMouth, () => phase.value === 'playing'],
    ([compact, inspecting, speaking]) => {
      const el = controls.value
      if (!el || !compact || (!inspecting && !speaking)) return
      if (el.querySelector('textarea:focus, input:focus, [contenteditable]:focus')) return
      el.open = false
    }
  )
  const peaks = shallowRef<ReturnType<typeof actionPeaks>>()
  const speechMotion = ref<'auto' | 'speaking' | 'idle'>('auto')
  function releaseMotion(value = motion.value) {
    if (!value) return
    for (const url of Object.values(value).flat())
      if (url.startsWith('blob:')) URL.revokeObjectURL(url)
  }
  let disposed = false
  let inactive = false
  function loadPreview() {
    rates.value = emptyRates()
    rendererVersion.value = ''
    rendererError.value = ''
    previewStatus.value = 'loading'
    attempt.value++
    window.clearTimeout(readyTimer)
    readyTimer = window.setTimeout(() => {
      previewStatus.value = 'failed'
    }, 15000)
  }
  function audioEnded() {
    frame.value?.contentWindow?.postMessage(
      { type: 'museum-replay-save', turnId: current.value?.turnId },
      location.origin
    )
    pauseAudio(true)
  }
  function syncPreview() {
    if (!guide.value) return
    frame.value?.contentWindow?.postMessage(
      {
        type: 'museum-guide-preview',
        mediaBase: new URL(apiServerRequest.getUri({ url: '/' }), document.baseURI).href,
        visitVersion: visitVersion.value,
        mode: mode.value,
        replyLocale: playbackLocale.value,
        turn: displayTurn.value ? JSON.parse(JSON.stringify(displayTurn.value)) : undefined,
        audio: current.value?.audioReady ? cachedDebugSpeechUrl(current.value.turnId) : '',
        notice: visibleError.value || '',
        phase: phase.value,
        recording: recording.value,
        transcript: liveText.value,
        volume: volume.value,
        spoken: spoken.value,
        speechMotion: speechMotion.value,
        lipQuality: lipQuality.value,
        inspectMouth: inspectMouth.value,
        comparisonLabels: comparisonLabels.value,
        comparisonBottom: comparisonBottom.value,
        guide: {
          id: guide.value.id,
          name: guide.value.name,
          motionPeaks: peaks.value,
          motion: motion.value
        }
      },
      location.origin
    )
  }
  function previewMessage(event: MessageEvent) {
    if (inactive || event.origin !== location.origin || event.source !== frame.value?.contentWindow)
      return
    if (event.data?.type === 'museum-openlipsync-meter') {
      const { renderFps, sampleFps, firstMs } = event.data
      rates.value = { render: fps(renderFps), sample: fps(sampleFps), first: openingTime(firstMs) }
      return
    }
    if (event.data?.type === 'museum-openlipsync-status') {
      rendererVersion.value = event.data.engineVersion || ''
      rendererError.value = event.data.error || ''
      return
    }
    if (event.data?.type === 'museum-mouth-painted') {
      if (event.data.turnId === displayTurn.value?.turnId) painted(event.data.run, event.data.at)
      return
    }
    if (event.data?.type === 'museum-guide-preview-ready') {
      clearTimeout(readyTimer)
      previewStatus.value = 'ready'
      syncPreview()
      if (props.guideId === 'zhi-jin') syncMouth()
      return
    }
    if (event.data?.type !== 'museum-guide-preview-action') return
    const { action, text, comment, turnId, requestId } = event.data
    if (action === 'replay-start' && current.value?.turnId === turnId) {
      player.value?.pause()
      return
    }
    if (action === 'compose') {
      if (
        event.data.visitVersion === visitVersion.value &&
        typeof text === 'string' &&
        text.length <= 400
      )
        void settingsPanel.value?.compose(text)
      return
    }
    if (action === 'feedback') {
      if (typeof requestId !== 'string') return
      const reply = (ok: boolean, message?: string) =>
        frame.value?.contentWindow?.postMessage(
          {
            type: 'museum-guide-feedback-result',
            requestId,
            ok,
            message
          },
          location.origin
        )
      if (
        current.value?.turnId !== turnId ||
        typeof text !== 'string' ||
        typeof comment !== 'string'
      ) {
        reply(false, uiText('请重新选择本轮回答中的原文。'))
        return
      }
      void sendGuideFeedback(turnId, text, comment).then(
        () => reply(true),
        () => reply(false, uiText('反馈未保存，请重试。'))
      )
      return
    }
    if (action === 'cancel') {
      stopCurrent()
      return
    }
    if (mode.value !== 'voice') return
    if (event.data.action === 'start') startRecording()
    if (event.data.action === 'stop') finishRecording()
    if (event.data.action === 'cancel-recording' && capture.value && !finalizingVoice.value) {
      releaseCapture()
      microphoneHint.value = uiText('录音已中断，请再次按住说话，或轻点舞台麦克风录音。')
    }
  }
  watch(
    [
      mode,
      visitVersion,
      playbackLocale,
      displayTurn,
      visibleError,
      phase,
      recording,
      liveText,
      () => guide.value?.name,
      speechMotion,
      lipQuality,
      inspectMouth,
      comparisonLabels,
      comparisonBottom,
      motion
    ],
    syncPreview
  )
  watch(spoken, (range) =>
    frame.value?.contentWindow?.postMessage(
      {
        type: 'museum-guide-readalong',
        clock: recordingClock(),
        range,
        turnId: displayTurn.value?.turnId
      },
      location.origin
    )
  )
  watch(volume, (level) =>
    frame.value?.contentWindow?.postMessage({ type: 'museum-guide-volume', level }, location.origin)
  )
  watch(mode, () => {
    localError.value = ''
    releaseCapture()
    if (phase.value === 'playing') player.value?.pause()
  })
  onMounted(async () => {
    if (controls.value && controls.value.parentElement!.clientWidth < 640)
      controls.value.open = false
    window.addEventListener('message', previewMessage)
    loadPreview()
    if (props.guideId === 'zhi-jin') void preheat()
    void restore()
    const groups = await accessActionGroups(props.guideId).catch(() => [])
    if (disposed) return
    const loaded = await actionPlaylist(
      groups,
      (item) => new URL(actionVideoUrl(item), document.baseURI).href
    )
    if (disposed) releaseMotion(loaded)
    else {
      peaks.value = actionPeaks(groups)
      motion.value = loaded
    }
  })
  onDeactivated(() => {
    inactive = true
    clearDrafts()
    reset()
  })
  onActivated(() => {
    if (inactive) {
      inactive = false
      if (props.guideId === 'zhi-jin') void preheat()
      void restore()
    }
  })
  watch(
    visitKey,
    () => {
      clearDrafts()
      void restore()
    },
    { flush: 'sync' }
  )
  onBeforeUnmount(() => {
    disposed = true
    clearTimeout(readyTimer)
    releaseCapture()
    window.removeEventListener('message', previewMessage)
    releaseMotion()
  })
</script>
<style scoped>
  .turn-status {
    display: grid;
    gap: 5px;
    margin-top: 8px;
    font-size: 13px;
    line-height: 1.45;
    overflow-wrap: anywhere;
  }

  .turn-status [role='alert'] {
    color: var(--el-color-danger);
  }

  .diagnostic {
    max-width: 100%;
    color: var(--el-text-color-secondary);
    cursor: pointer;

    p {
      margin: 4px 0;
      overflow-wrap: anywhere;
    }
  }

  .context-note {
    color: var(--el-text-color-secondary);
  }

  .reply-player {
    width: 100%;
    height: 34px;
    margin-top: 6px;
  }

  .preview-stage {
    --panel-inset: clamp(6px, 1.2vw, 18px);

    position: relative;
    container: kiosk-stage / inline-size;
    box-sizing: border-box;
    width: min(100cqw, calc(100cqh * 16 / 9));
    aspect-ratio: 16 / 9;
    padding: var(--panel-inset);
    overflow: clip;
    background: #fff url('@/assets/images/digital-human/hologram-cabin.webp') center / cover
      no-repeat;
    border-radius: 10px;
  }

  .client-screen {
    position: absolute;
    inset: 0;
    display: block;
    width: 100%;
    height: 100%;
    visibility: hidden;
    border: 0;
  }

  .client-screen.ready {
    visibility: visible;
  }

  .collapsed-mic-status {
    position: absolute;
    inset-block-end: var(--panel-inset);
    inset-inline: var(--panel-inset);
    width: fit-content;
    max-width: calc(100% - 2 * var(--panel-inset));
    padding: 6px 12px;
    margin: 0 auto;
    color: var(--el-text-color-primary);
    text-align: center;
    pointer-events: none;
    background: var(--el-bg-color-overlay);
    border-radius: 8px;
  }

  .mode-panel[open] + .collapsed-mic-status {
    display: none;
  }

  .preview-status {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    gap: 12px;
    align-items: center;
    justify-content: center;
  }

  @container kiosk-stage (max-width: 460px) {
    .mode-panel[open] {
      padding: 10px 12px;
    }

    .mode-panel[open] > summary {
      padding-bottom: 6px;
    }
  }
</style>

<style scoped>
  .lip-controls {
    position: absolute;
    bottom: var(--panel-inset);
    left: var(--panel-inset);
    z-index: 2;
    max-width: calc(100% - 2 * var(--panel-inset));
    font:
      500 clamp(11px, 1.06cqw, 14px) / 1.4 system-ui,
      sans-serif;
    color: var(--el-text-color-primary, #203046);
    background: var(--el-bg-color, #fff);
    border: 1px solid var(--el-border-color-lighter, #dfe7ed);
    border-radius: 12px;
    box-shadow: 0 6px 20px #273c581a;
  }

  .lip-toolbar {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: center;
    padding: 6px;
  }

  .lip-title {
    padding-inline: 6px;
    font-weight: 650;
    letter-spacing: -0.025em;
  }

  .lip-title b {
    font:
      600 0.93em/1.4 ui-monospace,
      monospace;
    color: var(--el-color-primary, #3070cc);
    letter-spacing: normal;
  }

  .lip-rates {
    display: grid;
    grid-template-columns: 1fr 1.24fr 1fr;
    padding: 7px 0;
    margin: 0 10px;
    border-top: 1px solid var(--el-border-color-lighter, #dfe7ed);
  }

  .lip-rates div {
    padding-inline: clamp(4px, 1.1cqw, 14px);
  }

  .lip-rates div:first-child {
    padding-inline-start: 2px;
  }

  .lip-rates div + div {
    border-inline-start: 1px solid var(--el-border-color-lighter, #dfe7ed);
  }

  .lip-rates dt {
    font-size: 0.93em;
    color: var(--el-text-color-regular, #53637a);
  }

  .lip-rates dd {
    margin: 2px 0 0;
    font:
      650 1.04em/1.3 ui-monospace,
      monospace;
    font-variant-numeric: tabular-nums;
  }

  .lip-rates [data-rate='first'] {
    color: var(--el-color-primary, #3070cc);
  }

  .lip-title::before {
    display: inline-block;
    width: 7px;
    height: 7px;
    margin-inline-end: 6px;
    vertical-align: 0.12em;
    content: '';
    background: var(--el-text-color-placeholder, #adb5c2);
    border-radius: 50%;
  }

  .lip-title[data-state='ready']::before {
    background: var(--el-color-success, #2a996e);
  }

  .lip-title[data-state='fallback']::before {
    background: var(--el-color-warning, #c98627);
  }

  .lip-controls :is(select, button) {
    height: 30px;
    padding: 0 6px;
    font: inherit;
    color: inherit;
    cursor: pointer;
    background: var(--el-fill-color-light, #f3f6f9);
    border: 1px solid transparent;
    border-radius: 7px;
  }

  .lip-controls button[aria-pressed='true'],
  .lip-controls :is(button, select):hover {
    color: var(--el-color-primary, #3070cc);
    background: var(--el-color-primary-light-9, #ebf4ff);
    border-color: var(--el-color-primary-light-7, #b8d6ff);
  }

  .lip-controls small {
    display: block;
    max-width: 24em;
    padding: 0 10px 8px;
    font-size: 12px;
    color: var(--el-color-warning-dark-2, #a76411);
  }

  @container kiosk-stage (max-width: 960px) {
    .lip-toolbar {
      gap: 3px;
    }

    .lip-title {
      padding-inline: 3px;
    }
  }

  @container kiosk-stage (max-width: 560px) {
    .lip-title {
      flex-basis: 100%;
    }

    .lip-rates {
      padding-block: 4px;
      margin-inline: 6px;
    }

    .lip-toolbar {
      gap: 3px;
      padding: 3px;
    }

    .lip-controls :is(select, button) {
      height: 24px;
      padding: 0 2px;
    }
  }
</style>
