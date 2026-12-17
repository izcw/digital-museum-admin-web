import { apiServerRequest } from './auth'
import { guideRequest, submitGuideTurn } from '@/guide-sdk/conversation'
import type { TurnTrace } from './conversation-records'
import type { LipPlaybackSnapshot } from '@/guide-sdk/analysis'
import {
  guideEvents,
  normalizeTurn,
  readSpeechStream,
  type SpeechStreamListener
} from './guide-speech-stream'
export type { SpeechStreamListener } from './guide-speech-stream'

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

async function requestStream(
  path: string,
  payload: FormData | object,
  signal: AbortSignal,
  lipSync: boolean
) {
  const response = await fetch(apiServerRequest.getUri({ url: path }), {
    ...guideRequest(payload, lipSync, signal),
    credentials: 'include'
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
  const { turn, streamed } = await submitGuideTurn(
    request,
    audio,
    asrAudio,
    (payload) => requestStream('/ai-debug/turns', payload, signal, !!listener.onLipSync),
    guideEvents(listener)
  )
  return { turn: normalizeTurn(turn), streamed }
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
  const response = cached
    ? undefined
    : await requestStream(url, access, signal, !!listener.onLipSync)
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
  metrics: LipPlaybackSnapshot & {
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
