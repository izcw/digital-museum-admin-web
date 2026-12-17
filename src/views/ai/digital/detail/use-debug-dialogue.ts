import { uiText } from '@/locales/labels'
import { createGuideId as newDebugId } from './guide-uuid'
import { computed, onScopeDispose, ref, shallowRef } from 'vue'
import { isAxiosError } from 'axios'
import {
  cancelDebugTurn,
  cachedDebugSpeechUrl,
  readDebugSession,
  readDebugSpeech,
  reportDebugPlayback,
  submitDebugTurn,
  type DebugRequest,
  type DebugTurn,
  type SpeechAccess
} from '@/api/guide-debug'
import type { TurnAnalytics } from '@/api/conversation-records'
import type { LipPlaybackSnapshot } from '@/guide-sdk/analysis'
import { useDebugSpeechPlayer } from './use-debug-speech-player'
import { codeForVisit, debugVisits, visitForCode } from './debug-visit-directory'

export async function debugError(error: unknown) {
  if (isAxiosError(error)) {
    const data =
      error.response?.data instanceof Blob
        ? await error.response.data
            .text()
            .then((s) => JSON.parse(s))
            .catch(() => null)
        : error.response?.data
    const message = Array.isArray(data?.message) ? data.message.join('，') : data?.message
    if (typeof message === 'string' && message.trim()) return message
    if (error.response?.status === 403) return uiText('当前账户没有数字人调试权限。')
    if (error.response?.status === 401) return uiText('登录已过期，请重新登录。')
    return uiText('无法连接调试服务，请检查连接后重试。')
  }
  return error instanceof Error ? error.message : uiText('调试请求未完成，请重试。')
}
type BuildRequest = (
  sessionId: string,
  turnId: string,
  signal: AbortSignal
) => Promise<DebugRequest>
type TurnInput = {
  build: BuildRequest
  file?: File
  recognitionAudio?: () => File | undefined
  text?: string
  turnId?: string
  releasedAt?: number
  speech: SpeechAccess
}
export function useDebugDialogue(
  storageKey: () => string,
  mouth?: import('./use-ayang-mouth').AyangAnimation
) {
  const sessionId = ref('')
  const resumeCode = ref('')
  const canResume = ref(false)
  const visitVersion = ref(0)
  const turns = shallowRef<DebugTurn[]>([])
  const current = shallowRef<DebugTurn>()
  const error = ref('')
  const phase = ref<'idle' | 'restoring' | 'preparing' | 'asking' | 'speech' | 'playing'>('idle')
  const streaming = ref(false)
  const busy = computed(
    () =>
      ['restoring', 'preparing', 'asking'].includes(phase.value) ||
      (streaming.value && !current.value)
  )
  const pendingQuestion = ref('')
  const motionPlan = shallowRef<NonNullable<DebugTurn['trace']>['motionPlan']>()
  const streamingAnswer = ref('')
  const streamingId = ref('')
  let controller: AbortController | undefined
  const lastInput = shallowRef<TurnInput>()
  const canRetry = computed(() => !!lastInput.value)
  let activeId = ''
  let requestOrigin = 0
  let speechOrigin = 0
  const liveMetrics = shallowRef<TurnAnalytics>({})
  let playbackMetrics: TurnAnalytics = {}
  let pendingMetrics: Parameters<typeof reportDebugPlayback>[1] = {}
  const elapsed = () => Math.max(0, Math.round(performance.now() - requestOrigin))
  const playback = useDebugSpeechPlayer(
    elapsed,
    metric,
    (value) => {
      phase.value = value
    },
    (message) => {
      error.value = message
    },
    mouth
  )
  const { audioUrl, player, readyAudio, playing, pauseAudio, playbackError } = playback
  let monitor = 0
  function refreshDirectory(event: StorageEvent) {
    const scope = storageKey()
    if (!event.key || (scope && event.key.startsWith(scope + ':resume:')))
      canResume.value = debugVisits(scope).size > 0
  }
  window.addEventListener('storage', refreshDirectory)
  function saveSession() {
    try {
      if (storageKey()) sessionStorage.setItem(storageKey(), sessionId.value)
    } catch {
      /* memory-only tab */
    }
  }
  function setVisitor(id: string) {
    resumeCode.value = id ? codeForVisit(storageKey(), id) : ''
    canResume.value = debugVisits(storageKey()).size > 0
    sessionId.value = id
    saveSession()
  }
  function nextTurn() {
    if (!sessionId.value) {
      setVisitor(newDebugId())
    }
    return { sessionId: sessionId.value, turnId: newDebugId() }
  }
  function remember(turn: DebugTurn) {
    if (turn.turnId === activeId && Object.keys(playbackMetrics).length)
      turn = {
        ...turn,
        trace: { ...turn.trace, analytics: { ...turn.trace?.analytics, ...playbackMetrics } }
      }
    current.value = turn
    turns.value = [...turns.value.filter((item) => item.turnId !== turn.turnId), turn].sort(
      (a, b) => (a.number ?? 0) - (b.number ?? 0)
    )
    if (
      turn.turnId === activeId &&
      turn.status === 'completed' &&
      Object.keys(pendingMetrics).length
    ) {
      const values = pendingMetrics
      pendingMetrics = {}
      void reportDebugPlayback(activeId, values).catch(() => undefined)
    }
  }
  function metric(values: Parameters<typeof reportDebugPlayback>[1]) {
    if (!activeId) return
    for (const key of [
      'mouthDriveStart',
      'mouthFrameReady',
      'voiceOnset',
      'mouthFirstOpen'
    ] as const)
      if (values[key] !== undefined) playbackMetrics[key] = values[key]
    if (values.firstAnswerText !== undefined)
      playbackMetrics.firstAnswerText = values.firstAnswerText
    if (values.openingGapMs !== undefined) playbackMetrics.splitHandoffGapMs = values.openingGapMs
    if (values.bridgeGapMs !== undefined) playbackMetrics.bridgeHandoffGapMs = values.bridgeGapMs
    if (values.firstAudioPacket !== undefined)
      playbackMetrics.firstAudioPacket = values.firstAudioPacket
    if (values.packetToFirstSound !== undefined)
      playbackMetrics.packetToFirstSound = values.packetToFirstSound
    if (values.firstSoundMs !== undefined) playbackMetrics.firstSound = values.firstSoundMs
    if (values.readyMs !== undefined) playbackMetrics.ready = values.readyMs
    if (values.playbackEndMs !== undefined) playbackMetrics.playbackEndMs = values.playbackEndMs
    if (values.playbackMs !== undefined) playbackMetrics.playbackMs = values.playbackMs
    if (values.durationMs !== undefined) playbackMetrics.replyAudioMs = values.durationMs
    Object.assign(
      playbackMetrics,
      Object.fromEntries(
        Object.entries(values).filter(([key]) =>
          /^playSegment[1-9]\d{0,2}(?:Start|End)Ms$/.test(key)
        )
      )
    )
    liveMetrics.value = { ...playbackMetrics }
    Object.assign(pendingMetrics, values)
    if (current.value?.turnId === activeId) remember(current.value)
  }
  function reset() {
    controller?.abort()
    controller = undefined
    clearTimeout(monitor)
    playback.release()
    liveMetrics.value = {}
    playbackMetrics = {}
    pendingMetrics = {}
    streaming.value = false
    streamingAnswer.value = streamingId.value = ''
    phase.value = 'idle'
    pendingQuestion.value = error.value = ''
    lastInput.value = undefined
    activeId = ''
    requestOrigin = 0
  }
  function newVisitor() {
    reset()
    turns.value = []
    current.value = undefined
    setVisitor(newDebugId())
    visitVersion.value++
  }
  function lockVisitor() {
    reset()
    turns.value = []
    current.value = undefined
    setVisitor('')
    visitVersion.value++
  }
  async function restore() {
    reset()
    turns.value = []
    current.value = undefined
    sessionId.value = resumeCode.value = ''
    visitVersion.value++
    canResume.value = debugVisits(storageKey()).size > 0
    let saved = ''
    try {
      saved = sessionStorage.getItem(storageKey()) || ''
    } catch {
      /* inaccessible storage */
    }
    if (!/^[\da-f-]{36}$/i.test(saved)) {
      return
    }
    await openVisit(saved, false)
  }
  async function resumeVisitor(code: string) {
    const target = visitForCode(storageKey(), code)
    if (!target) throw new Error(uiText('续聊码无效或当前账号没有该调试会话。'))
    reset()
    await openVisit(target, true)
  }
  async function openVisit(id: string, explicit: boolean) {
    const scope = storageKey()
    const active = new AbortController()
    controller = active
    phase.value = 'restoring'
    try {
      const list = await readDebugSession(id, active.signal)
      if (active.signal.aborted || scope !== storageKey()) {
        if (explicit) throw new Error(uiText('访客已经切换。'))
        return
      }
      if (list.some((t) => t.sessionId !== id))
        throw new Error(uiText('调试服务返回了其他会话的记录。'))
      setVisitor(id)
      if (explicit) visitVersion.value++
      turns.value = list
      current.value = list.at(-1)
      if (current.value?.status === 'processing') {
        activeId = current.value.turnId
        phase.value = 'asking'
        monitorTurn(active, performance.now())
        return
      }
    } catch (e) {
      if (active.signal.aborted || scope !== storageKey()) {
        if (explicit) throw new Error(uiText('访客已经切换。'))
        return
      }
      const message = await debugError(e)
      if (!active.signal.aborted) {
        error.value = message
        phase.value = 'idle'
      }
      if (explicit) throw new Error(message)
    }
    if (!active.signal.aborted) phase.value = 'idle'
  }
  async function speak(access: SpeechAccess, live = false) {
    const turn = current.value
    if (!turn || turn.status !== 'completed' || !turn.answer) return
    controller?.abort()
    speechOrigin = (live && requestOrigin) || performance.now()
    playback.begin(live && Boolean(requestOrigin))
    const active = new AbortController()
    controller = active
    activeId = turn.turnId
    phase.value = 'speech'
    error.value = ''
    try {
      const done = await readDebugSpeech(turn.turnId, turn.audioReady, access, active.signal, {
        onLipSync:
          mouth &&
          ((index, packet) => {
            if (!active.signal.aborted) mouth.receive(index, packet)
          }),
        onTurn(t) {
          if (!active.signal.aborted) remember(t)
        },
        onAudio(blob, text, packet) {
          if (active.signal.aborted) return
          const words = text ?? (turn.audioReady ? turn.answer : undefined)
          mouth?.transcript(words)
          playback.append(blob, words, packet)
        },
        onAudioReset() {
          if (!active.signal.aborted) playback.discardClips()
        }
      })
      if (active.signal.aborted) return
      finishSpeech(done || { ...turn, audioReady: true, speechError: undefined })
    } catch (e) {
      await showStreamError(e, active)
    }
  }
  async function showStreamError(cause: unknown, active: AbortController) {
    if (active.signal.aborted) return
    playback.release()
    phase.value = 'idle'
    const message = await debugError(cause)
    if (active.signal.aborted) return
    error.value = message
    const turn = current.value
    if (turn?.status === 'completed' && !turn.audioReady)
      remember({ ...turn, speechError: message })
  }
  function finishSpeech(turn: DebugTurn) {
    remember(turn)
    if (turn.speechError) {
      error.value = turn.speechError
      // A later synthesis failure can arrive before the approved opening starts playing.
      playback.finish('', false)
      return
    }
    playback.finish(turn.audioReady ? cachedDebugSpeechUrl(turn.turnId) : '')
  }
  async function accept(turn: DebugTurn, active: AbortController) {
    if (active.signal.aborted) return
    remember(turn)
    pendingQuestion.value = ''
    if (turn.status === 'processing') {
      monitorTurn(active, performance.now())
      return
    }
    phase.value = 'idle'
    if (turn.status === 'completed') {
      if (requestOrigin && playbackMetrics.firstAnswerText === undefined)
        metric({ firstAnswerText: elapsed() })
      if (lastInput.value && requestOrigin) await speak(lastInput.value.speech, true)
    } else {
      playback.release()
      error.value =
        turn.errorMessage ||
        turn.userMessage ||
        (turn.status === 'cancelled' ? uiText('本轮已取消。') : uiText('本轮未完成，可以重试。'))
    }
  }
  function monitorTurn(active: AbortController, since: number) {
    monitor = window.setTimeout(async () => {
      if (active.signal.aborted) return
      try {
        const list = await readDebugSession(sessionId.value, active.signal)
        if (active.signal.aborted) return
        const turn = list.find((row) => row.turnId === activeId)
        if (turn && turn.status !== 'processing') {
          await accept(turn, active)
          return
        }
        if (performance.now() - since < 160000) {
          monitorTurn(active, since)
          return
        }
        error.value = uiText('等待时间较长，可重新读取本轮状态。')
      } catch (e) {
        const message = await debugError(e)
        if (!active.signal.aborted) error.value = message
      }
      if (!active.signal.aborted) phase.value = 'idle'
    }, 1100)
  }
  async function submit(input: TurnInput, retry = false) {
    if (busy.value) return
    controller?.abort()
    playback.begin(true)
    liveMetrics.value = {}
    playbackMetrics = {}
    pendingMetrics = {}
    streaming.value = false
    const active = new AbortController()
    controller = active
    if (!retry) activeId = input.turnId || nextTurn().turnId
    motionPlan.value = undefined
    streamingId.value = activeId
    streamingAnswer.value = ''
    lastInput.value = input
    requestOrigin = (!retry && input.releasedAt) || performance.now()
    speechOrigin = requestOrigin
    error.value = ''
    pendingQuestion.value = input.text || ''
    current.value = undefined
    phase.value = 'preparing'
    try {
      const request = await input.build(sessionId.value, activeId, active.signal)
      if (active.signal.aborted) return
      phase.value = 'asking'
      streaming.value = true
      const { turn, streamed } = await submitDebugTurn(
        { ...request, ...input.speech, retry },
        input.file,
        active.signal,
        {
          onLipSync:
            mouth &&
            ((index, packet) => {
              if (!active.signal.aborted) mouth.receive(index, packet)
            }),
          onMotionPlan(cues) {
            if (!active.signal.aborted) motionPlan.value = cues
          },
          onText(text, question) {
            if (active.signal.aborted) return
            streamingAnswer.value = text
            if (question) pendingQuestion.value = question
            if (text.trim() && playbackMetrics.firstAnswerText === undefined)
              metric({ firstAnswerText: elapsed() })
          },
          onTurn(t) {
            if (active.signal.aborted) return
            remember(t)
            if (t.status === 'completed') {
              pendingQuestion.value = ''
              if (phase.value === 'asking') phase.value = 'speech'
              if (playbackMetrics.firstAnswerText === undefined)
                metric({ firstAnswerText: elapsed() })
            } else if (t.status !== 'processing') playback.release()
          },
          onAudio(clip, text, packet) {
            if (active.signal.aborted) return
            mouth?.transcript(text)
            playback.append(clip, text, packet)
          },
          onAudioReset() {
            if (active.signal.aborted) return
            motionPlan.value = undefined
            playback.discardClips()
            streamingAnswer.value = ''
            phase.value = 'asking'
          }
        },
        input.recognitionAudio?.()
      )
      if (active.signal.aborted) return
      streaming.value = false
      if (streamed && turn.status === 'completed') {
        pendingQuestion.value = ''
        finishSpeech(turn)
        // A duplicate submission or recovered turn can already have a cached recording.
        if (turn.audioReady && !audioUrl.value) await speak(input.speech)
      } else await accept(turn, active)
    } catch (e) {
      if (!active.signal.aborted) {
        streaming.value = false
        await showStreamError(e, active)
      }
    }
  }
  async function cancel() {
    const wasSent = streaming.value || phase.value === 'asking'
    const id = activeId
    controller?.abort()
    clearTimeout(monitor)
    playback.release()
    streaming.value = false
    phase.value = 'idle'
    pendingQuestion.value = ''
    streamingAnswer.value = streamingId.value = ''
    if (wasSent && id) {
      try {
        await cancelDebugTurn(id)
        if (id === activeId) error.value = uiText('本轮已取消。')
      } catch (e) {
        const message = await debugError(e)
        if (id === activeId) error.value = message
      }
    }
  }
  function selectTurn(id: string) {
    if (busy.value) return
    const selected = turns.value.find((turn) => turn.turnId === id)
    if (!selected) return
    reset()
    current.value = selected
    activeId = selected.turnId
  }
  async function retry() {
    if (lastInput.value) await submit(lastInput.value, true)
    else await restore()
  }
  onScopeDispose(() => {
    window.removeEventListener('storage', refreshDirectory)
    reset()
  })
  return {
    liveMetrics,
    noteLipSnapshot(id: string, startedAt: number, snapshot: LipPlaybackSnapshot) {
      // Only the first, live answer owns this record. Ignore late messages and replays.
      if (!requestOrigin || id !== activeId || startedAt !== performance.timeOrigin + requestOrigin)
        return
      const added = Object.fromEntries(
        Object.entries(snapshot).filter(
          ([key, value]) =>
            value !== undefined && playbackMetrics[key as keyof LipPlaybackSnapshot] === undefined
        )
      )
      if (!Object.keys(added).length) return
      Object.assign(playbackMetrics, added)
      metric(added)
    },
    noteMouth(
      key: 'mouthDriveStart' | 'mouthFrameReady' | 'voiceOnset' | 'mouthFirstOpen',
      at: number
    ) {
      if (playbackMetrics[key] === undefined)
        metric({ [key]: Math.max(0, Math.round(at - requestOrigin)) })
    },
    speechStartedAt: () => performance.timeOrigin + (speechOrigin || performance.now()),
    recordingClock: playback.recordingClock,
    spoken: playback.spoken,
    sessionId,
    resumeCode,
    canResume,
    visitVersion,
    turns,
    current,
    phase,
    busy,
    error,
    audioUrl,
    player,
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
  }
}
