import { apiServerRequest } from './auth'
import { createGuideSpeechSequence, guideSpeechAccept } from '@/guide-sdk/speech-sequence'
import type { TurnTrace } from './conversation-records'

export type DebugMode = 'voice' | 'text' | 'narration' | 'upload'

export interface DebugLibrary {
  id: string
  name: string
  documents: {
    id: string
    name: string
    path?: string
    segments: string[]
    segmentNumbers: number[]
  }[]
}

export interface DebugRequest {
  sessionId: string
  turnId: string
  mode: DebugMode
  text?: string
  guideId: string
  guideName: string
  language: string
  persona?: string
  voiceId?: string
  speechModel?: string
  chatModel?: string
  chatEndpoint?: string
  chatCredential?: string
  rate?: number
  pitch?: number
  volume?: number
  collectionIds?: string[]
  knowledge?: DebugLibrary[]
  ruleIds?: string[]
  phraseIds?: string[]
  durationMs?: number
  retry?: boolean
  liveAsrReceipt?: string
}
export interface DebugTurn {
  deviceNumber?: number
  turnId: string
  sessionId: string
  guideId?: string
  guideName?: string
  number?: number
  status: 'completed' | 'processing' | 'failed' | 'cancelled'
  question: string
  answer: string
  userMessage?: string
  errorMessage?: string
  audioReady: boolean
  speechError?: string
  trace?: TurnTrace
}

export interface SpeechAccess {
  speechEndpoint?: string
  speechCredential?: string
}

function turnUrl(id: string) {
  return '/ai-debug/turns/' + encodeURIComponent(id)
}
export function cachedDebugSpeechUrl(id: string) {
  return new URL(apiServerRequest.getUri({ url: turnUrl(id) + '/speech' }), document.baseURI).href
}

export type MouthEvent =
  | { type: 'mouth-start' | 'mouth-error' | 'mouth-end' }
  | { type: 'mouth-frame'; frame: { pts: number; open?: boolean; png?: string; center?: number[] } }
export interface SpeechStreamListener {
  mouthWeights?: string
  mouthMotion?: string
  onMouth?(event: MouthEvent): void
  onMotionPlan?(cues: NonNullable<TurnTrace['motionPlan']>): void
  onText?(text: string, question?: string): void
  onTurn(turn: DebugTurn): void
  onAudio(clip: Blob, text?: string, packet?: boolean): void
  onAudioReset(): void
}
function normalizeTurn(turn: DebugTurn): DebugTurn {
  return { ...turn, speechError: turn.trace?.analytics?.speechError ?? turn.speechError }
}

// A line may span many network chunks, especially for WAV. Join once per complete event.
async function readSpeechStream(
  response: Response,
  id: string,
  listener: SpeechStreamListener
): Promise<DebugTurn> {
  if (!response.body) throw new Error('播报连接没有返回内容。')
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  const fragments: string[] = []
  let size = 0
  const sequence = createGuideSpeechSequence(id)
  let terminal: DebugTurn | undefined
  function dispatch(line: string) {
    if (!line.trim()) return
    const event = JSON.parse(line)
    if (terminal) throw new Error('播报结束后收到多余数据。')
    if (event.type === 'error') throw new Error(event.message || '本轮播报中断。')
    if (['mouth-start', 'mouth-frame', 'mouth-end', 'mouth-error'].includes(event.type)) {
      listener.onMouth?.(event)
      return
    }
    if (event.type === 'motion-plan') {
      if (event.turnId === id && Array.isArray(event.cues)) listener.onMotionPlan?.(event.cues)
      return
    }
    if (event.type === 'text') {
      sequence.text(event.turnId, event.text)
      listener.onText?.(event.text, typeof event.question === 'string' ? event.question : undefined)
      return
    }
    if (event.type === 'audio-reset') {
      sequence.reset(event.turnId)
      listener.onAudioReset()
      return
    }
    if (event.type === 'turn' || event.type === 'done') {
      if (event.turn?.turnId !== id) throw new Error('播报返回的问答记录不匹配。')
      if (event.type === 'done') terminal = normalizeTurn(event.turn)
      else {
        sequence.turn(event.turn.status)
        listener.onTurn(normalizeTurn(event.turn))
      }
      return
    }
    const packet = event.type === 'opening-packet'
    const text = packet ? sequence.packet(event) : sequence.audio(event)
    const data = atob(event.audio)
    const bytes = new Uint8Array(data.length)
    for (let i = 0; i < data.length; i++) bytes[i] = data.charCodeAt(i)
    listener.onAudio(new Blob([bytes], { type: event.mime }), text, packet)
  }
  try {
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      const pieces = value.split('\n')
      for (let i = 0; i < pieces.length; i++) {
        size += pieces[i].length
        if (size > 24 * 1024 * 1024) throw new Error('单段播报数据超过大小限制。')
        if (pieces[i]) fragments.push(pieces[i])
        if (i < pieces.length - 1) {
          dispatch(fragments.join(''))
          fragments.length = 0
          size = 0
        }
      }
    }
    if (fragments.length) dispatch(fragments.join(''))
    if (!terminal) throw new Error('播报连接中断，可以从本轮记录重试。')
    return terminal
  } finally {
    await reader.cancel().catch(() => {})
    reader.releaseLock()
  }
}

async function requestStream(
  path: string,
  payload: FormData | object,
  signal: AbortSignal,
  mouthMotion?: string,
  mouthWeights?: string
) {
  const multipart = payload instanceof FormData
  const response = await fetch(apiServerRequest.getUri({ url: path }), {
    method: 'POST',
    credentials: 'include',
    headers: {
      Accept: guideSpeechAccept + '; gesture-plan=1; gesture-groups=1; gesture-direction=1',
      ...(mouthWeights === 'original' && { 'X-Guide-Mouth-Weights': 'original' }),
      ...(mouthMotion && { 'X-Guide-Mouth-Motion': mouthMotion }),
      ...(!multipart && { 'Content-Type': 'application/json' })
    },
    body: multipart ? payload : JSON.stringify(payload),
    signal: AbortSignal.any([signal, AbortSignal.timeout(300000)])
  })
  if (!response.ok) {
    const error = await response.json().catch(() => null)
    throw new Error(
      typeof error?.message === 'string'
        ? error.message
        : '调试请求失败（HTTP ' + response.status + '）。'
    )
  }
  return response
}
export async function submitDebugTurn(
  request: DebugRequest & SpeechAccess,
  audio: File | undefined,
  signal: AbortSignal,
  listener: SpeechStreamListener,
  asrAudio?: File
) {
  let payload: FormData | { request: DebugRequest } = { request }
  const encoded = JSON.stringify(request)
  if (audio || new Blob([encoded]).size > 80 * 1024) {
    payload = new FormData()
    payload.set('request', encoded)
    if (audio) payload.set('audio', audio, audio.name)
    if (asrAudio) payload.set('asrAudio', asrAudio, asrAudio.name)
  }
  const response = await requestStream(
    '/ai-debug/turns',
    payload,
    signal,
    listener.mouthMotion,
    listener.mouthWeights
  )
  if (response.headers.get('content-type')?.includes('application/x-ndjson'))
    return { turn: await readSpeechStream(response, request.turnId, listener), streamed: true }
  return { turn: normalizeTurn(await response.json()), streamed: false }
}
export async function readDebugSession(id: string, signal?: AbortSignal) {
  const { data } = await apiServerRequest.get<{ turns: DebugTurn[] }>(
    '/ai-debug/sessions/' + encodeURIComponent(id),
    { signal, timeout: 15000 }
  )
  return data.turns.map(normalizeTurn)
}
export async function cancelDebugTurn(id: string) {
  await apiServerRequest.delete(turnUrl(id) + '/cancel', { timeout: 12000 })
}
export async function readDebugSpeech(
  id: string,
  cached: boolean,
  access: SpeechAccess,
  signal: AbortSignal,
  listener: SpeechStreamListener
) {
  const url = turnUrl(id) + '/speech'
  const response = cached ? undefined : await requestStream(url, access, signal)
  if (response?.headers.get('content-type')?.includes('application/x-ndjson'))
    return readSpeechStream(response, id, listener)
  const clip = response
    ? await response.blob()
    : (
        await apiServerRequest.get<Blob>(url, {
          signal,
          timeout: 35000,
          responseType: 'blob'
        })
      ).data
  if (!clip.size || !clip.type.startsWith('audio/')) throw new Error('服务未返回可播放的语音。')
  listener.onAudio(clip)
}
export function reportDebugPlayback(
  id: string,
  metrics: {
    firstAnswerText?: number
    readyMs?: number
    firstAudioPacket?: number
    packetToFirstSound?: number
    openingGapMs?: number
    bridgeGapMs?: number
    mouthDriveStart?: number
    mouthFrameReady?: number
    voiceOnset?: number
    mouthFirstOpen?: number
    firstSoundMs?: number
    playbackEndMs?: number
    playbackMs?: number
    durationMs?: number
  }
) {
  return apiServerRequest.post(turnUrl(id) + '/playback', metrics, { timeout: 7000 })
}
export function sendGuideFeedback(id: string, text: string, comment: string) {
  return apiServerRequest.post(turnUrl(id) + '/feedback', { text, comment })
}
