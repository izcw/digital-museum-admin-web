import type { GuideAnalysisTurn } from './analysis'

import type { LiveTurnClock } from './turnTimeline'

export const narrationGestures = {
  idle: '自然站立',
  speaking: '常规讲解',
  pointing: '展品指引',
  pointingLeft: '指向观众左侧',
  pointingRight: '指向观众右侧',
  emphasis: '强调要点',
  greeting: '问候',
  farewell: '致谢'
} as const
export type NarrationCue = { start: number; group: keyof typeof narrationGestures }
export type GuideMode = 'voice' | 'text' | 'narration' | 'upload'

export interface GuideSettingsState {
  mode: GuideMode
  language: string
  voiceAge?: string
  voiceGender?: string
  voiceName?: string
  busy?: boolean
  recording?: boolean
  recordingLabel?: string
  status?: string
  error?: string
  microphoneId?: string
  microphoneLabel?: string
  level?: number
  transcript?: string
  turns?: { id: string; label: string }[]
  turnId?: string
  canRetry?: boolean
  canReplay?: boolean
  canCancel?: boolean
  retryLabel?: string
  replayLabel?: string
  liveClock?: LiveTurnClock
  analysisTurn?: GuideAnalysisTurn
}

export type GuideSettingsAction =
  | { type: 'mode'; value: GuideMode }
  | { type: 'language' | 'microphone' | 'select'; value: string }
  | { type: 'submit'; mode: 'text' | 'narration'; value: string; cues?: NarrationCue[] }
  | { type: 'upload'; file: File; durationMs?: number }
  | { type: 'record' | 'cancel' | 'new' | 'retry' | 'replay' }
