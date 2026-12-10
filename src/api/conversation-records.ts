import type { TurnAnalytics } from '@/guide-sdk/analysis'
export type { ClockRange, StageUsage, TurnAnalytics } from '@/guide-sdk/analysis'
import { apiServerRequest } from './auth'

export interface ConversationSessionSummary {
  id: string
  startedAt: string
  schoolName: string
  deviceCode: string
  guideName: string
  turnCount: number
}

export interface ConversationTurn {
  id: string
  number: number
  question: string
  answer: string
}

export interface ConversationTurnMatch {
  session: ConversationSessionSummary
  turn: ConversationTurn
}

export interface ConversationSessionDetail extends ConversationSessionSummary {
  turns: ConversationTurn[]
}

export interface TurnRecord extends ConversationTurn {
  sessionId: string
  sessionStartedAt: string
  askedAt: string | null
  schoolName: string
  deviceCode: string
  guideName: string
  guideId: string | null
  deviceId?: number
  deviceNumber?: number
  status?: string
  shared?: boolean
  excluded?: boolean
  sourceInvalidated?: boolean
  correctedAnswer?: string | null
  inputMode?: string
  language?: string
  readyMs?: number | null
  firstSoundMs?: number | null
  estimatedCost?: number | null
  totalTokens?: number | null
}

export interface MemoryReference {
  id?: string
  sessionId?: string
  deviceNumber?: number
  number?: number
  question?: string
  answer?: string
  available: boolean
  usedAnswerAvailable?: boolean
}

export interface TurnEvidence {
  sourceScope?: string
  libraryId?: string | number
  knowledgeBaseId?: string | number
  resourceId?: string | number
  knowledgeBase?: string
  document?: string
  documentId?: string
  chunkId?: string
  version?: string
  locator?: string
  excerpt?: string
  sourceType?: 'collection' | 'knowledge' | 'theme-clip'
  media?: { type: 'image' | 'video'; src: string; title: string }[]
  answerQuote?: string
  cited?: boolean
  score?: number
  url?: string
}

export interface TurnStep {
  stage: string
  model?: string
  provider?: string
  version?: string
  status?: string
  durationMs?: number
  requestId?: string
  detail?: string
  startedAt?: string
  temperature?: number
  inputTokens?: number
  outputTokens?: number
  finishReason?: string
}

export interface TurnTrace {
  motionPlan?: {
    start: number
    group:
      | 'idle'
      | 'speaking'
      | 'greeting'
      | 'pointing'
      | 'pointingLeft'
      | 'pointingRight'
      | 'emphasis'
      | 'farewell'
  }[]
  startedAt?: string
  source?: string
  policy?: {
    event?: string
    source?: string
    stage?: string
    revision?: string | number
    blocked?: boolean
  }
  analytics?: TurnAnalytics
  replyAudio?: { url?: string; durationMs?: number; format?: string }
  requestId?: string
  inputMode?: string
  language?: string
  transcript?: string
  normalizedQuestion?: string
  retrievalQuery?: string
  answerMode?: 'direct' | 'generated'
  historyMethod?: string
  calendar?: string
  calculations?: string[]
  collectionStatistics?: { scope?: string; total: number }
  retrievalMethod?: string
  topK?: number
  contextRounds?: number
  audio?: { url?: string; durationMs?: number; format?: string }
  knowledgeBases?: string[]
  knowledgeBaseRefs?: { id: string | number; name: string }[]
  keyPoints?: (string | { text: string; color: string })[]
  evidence?: TurnEvidence[]
  feedback?: { text: string; comment: string; at?: string }[]
  steps?: TurnStep[]
  promptVersion?: string
  answerLanguage?: string
  voice?: string
  totalMs?: number
}

export interface UsageTurn {
  id: string
  sessionId: string
  askedAt: string | null
  ready?: number | null
  firstSound?: number | null
  firstAnswerText?: number | null
  tokens?: number | null
  cost?: number | null
  status?: string
}
export interface TokenDay {
  day: string
  tokens: number
  tokenTurns: number
  turns: number
}
export interface UsageSummary {
  tokenHistory?: { asOf: string; days: TokenDay[] }
  days?: { day: string; turns?: number | null; meanMs?: number | null }[]
  total: number
  totals?: {
    tokens: number | null
    cost: number | null
    tokenTurns: number
    costTurns: number
    partialCostTurns?: number
    costByStage?: Partial<Record<'asr' | 'answer' | 'related' | 'speech' | 'review', number | null>>
  }
  timings?: {
    readyCount: number
    readyMean: number | null
    readyMin: number | null
    readyMax: number | null
    readyMedian: number | null
    readyP95: number | null
    firstSoundCount: number
    firstSoundMean: number | null
    firstSoundP95: number | null
    firstTextCount?: number
    firstTextMedian?: number | null
    firstTextP95?: number | null
    withinTwoSeconds: number
  }
  inputs?: Record<string, number>
  outcomes?: Record<string, number>
  recent?: UsageTurn[]
  failures?: {
    id: string
    sessionId: string
    askedAt: string | null
    deviceCode?: string
    model?: string
    reason?: string
  }[]
}
export async function getUsageSummary(
  filters: Pick<TurnFilters, 'schoolName' | 'deviceCode' | 'guideName'> = {},
  signal?: AbortSignal
) {
  const { data } = await apiServerRequest.get<UsageSummary>('/conversation-records/usage', {
    params: filters,
    signal
  })
  return data
}

export interface TurnDetailRecord extends TurnRecord {
  trace: TurnTrace | null
  memoryReferences?: MemoryReference[]
  canManage?: boolean
}

export interface TurnFilters {
  keyword?: string
  schoolName?: string
  deviceCode?: string
  guideName?: string
  deviceId?: number
  deviceNumber?: number
}

export interface TurnFilterOptions {
  schoolNames: string[]
  deviceCodes: string[]
  guideNames: string[]
}

interface Page<T> {
  records: T[]
  total: number
}

export async function listTurnRecords(current: number, size: number, filters: TurnFilters = {}) {
  const { data } = await apiServerRequest.get<Page<TurnRecord>>('/conversation-records/records', {
    params: { ...filters, current, size }
  })
  return data
}

export async function getTurnFilterOptions(keyword?: string) {
  const { data } = await apiServerRequest.get<TurnFilterOptions>('/conversation-records/filters', {
    params: { keyword }
  })
  return data
}

export async function getTurnRecord(
  sessionId: string,
  id: string,
  keyword?: string,
  signal?: AbortSignal
) {
  const { data } = await apiServerRequest.get<TurnDetailRecord>(
    `/conversation-records/records/${encodeURIComponent(sessionId)}/${encodeURIComponent(id)}`,
    { params: { keyword }, signal }
  )
  return data
}

export interface DeviceMemorySummary {
  deviceId: number
  deviceCode: string
  total: number
  lastAskedAt: string | null
  lastSyncedAt: string | null
  retentionDays: number | null
  canManage: boolean
}

function deviceMemoryPath(deviceId: number) {
  return `/device-memory/devices/${deviceId}`
}

export async function getDeviceMemorySummary(deviceId: number) {
  const { data } = await apiServerRequest.get<DeviceMemorySummary>(deviceMemoryPath(deviceId))
  return data
}

export async function updateDeviceMemoryRetention(deviceId: number, retentionDays: number | null) {
  await apiServerRequest.patch(deviceMemoryPath(deviceId), { retentionDays })
}

export type MemoryChange = Partial<Pick<TurnRecord, 'shared' | 'excluded' | 'correctedAnswer'>>

export async function updateTurnMemory(deviceId: number, turnId: string, change: MemoryChange) {
  await apiServerRequest.patch(
    `${deviceMemoryPath(deviceId)}/turns/${encodeURIComponent(turnId)}`,
    change
  )
}

export async function deleteTurnMemory(deviceId: number, turnId: string) {
  await apiServerRequest.delete(`${deviceMemoryPath(deviceId)}/turns/${encodeURIComponent(turnId)}`)
}

export async function listConversationSessions(current: number, size: number) {
  const { data } = await apiServerRequest.get<Page<ConversationSessionSummary>>(
    '/conversation-records/sessions',
    {
      params: { current, size }
    }
  )
  return data
}

export async function searchConversationTurns(keyword: string, current: number, size: number) {
  const { data } = await apiServerRequest.get<Page<ConversationTurnMatch>>(
    '/conversation-records/turns',
    {
      params: { keyword, current, size }
    }
  )
  return data
}

export async function getConversationSession(id: string) {
  const { data } = await apiServerRequest.get<ConversationSessionDetail>(
    `/conversation-records/sessions/${encodeURIComponent(id)}`
  )
  return data
}
