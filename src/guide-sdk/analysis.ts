export interface StageUsage {
  model?: string
  rates?: { input?: number; audio?: number; cached?: number; output?: number }
  input?: number | null
  output?: number | null
  total?: number | null
  audio?: number | null
  cached?: number | null
  cost?: number | null
  estimated?: boolean
  estimatedAudio?: boolean
  partial?: boolean
}
export interface ClockRange {
  start?: number
  end?: number
  segments?: ClockRange[]
}
export interface LipPlaybackSnapshot {
  lipRendererVersion?: string
  lipDriverVersion?: string
  lipQuality?: 'basic' | 'balanced' | 'detail'
  lipMotion?: 'auto' | 'speaking' | 'idle'
  lipCompare?: 'on' | 'off'
  lipRenderFps?: number
  lipSampleFps?: number
  lipFirstMs?: number
}

export interface TurnAnalytics extends LipPlaybackSnapshot {
  [key: `playSegment${number}${'Start' | 'End'}Ms`]: number | undefined
  inputReviewEndMs?: number
  openingCandidateMs?: number
  openingApprovedMs?: number
  fullReviewEndMs?: number
  recognition?: number
  understanding?: number
  answerTextGeneration?: number
  synthesis?: number
  mouthDriveStart?: number
  mouthFrameReady?: number
  voiceOnset?: number
  mouthFirstOpen?: number
  firstSound?: number
  timelineOriginAt?: number
  playbackEndMs?: number
  playbackMs?: number
  replyAudioMs?: number
  ready?: number
  firstCaptionVisible?: number
  firstCaptionFromAudioMs?: number
  asrConnectionMs?: number
  asrConnection?: { upgradeMs?: number; taskReadyMs?: number }
  firstCaptionFromLevelMs?: number
  audioMs?: number
  firstAnswerText?: number
  providerFirstTextMs?: number
  synthesisStart?: number
  firstAudioPacket?: number
  packetToFirstSound?: number
  finished?: number
  speechQueueMs?: number
  speechRequestCount?: number
  speechFailureStage?: string
  speechTraceId?: string
  speechStreamTraceId?: string
  synthesisMode?: string
  synthesisStartOrigin?: string
  splitHandoffGapMs?: number
  bridgeHandoffGapMs?: number
  splitHandoffStatus?: string
  bridgeHandoffStatus?: string
  usage?: StageUsage
  asrUsage?: StageUsage
  relatedUsage?: StageUsage
  reviewUsage?: StageUsage
  speechCalls?: number
  speechFailedCalls?: number
  speechError?: string | null
  speechCost?: number
  speechRatePer10k?: number
  billedChars?: number
  estimatedChars?: boolean
  stageRanges?: Record<string, ClockRange>
  answerTextParts?: {
    kind: string
    readyMs?: number
    readyAt?: number
    chars?: number
    source?: string
  }[]
  synthesisParts?: {
    kind: string
    durationMs?: number
    startedAt?: number
    endedAt?: number
    audioDurationMs?: number
    textChars?: number
    status?: string
    dispatched?: boolean
    queueMs?: number
    discarded?: boolean
  }[]
  resultWarning?: string
}

export interface GuideAnalysisTurn {
  number?: number | null
  status?: string
  trace?: {
    startedAt?: string
    inputMode?: string
    analytics?: TurnAnalytics
    audio?: { durationMs?: number }
    steps?: {
      stage: string
      startedAt?: string
      model?: string
      status?: string
      durationMs?: number
      inputTokens?: number
      outputTokens?: number
    }[]
  } | null
}

export const known = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0
export const count = (number: unknown) => (known(number) ? number.toLocaleString('zh-CN') : '—')
export const duration = (ms: unknown) =>
  !known(ms) ? '—' : ms < 1000 ? Math.round(ms) + ' ms' : (ms / 1000).toFixed(2) + ' 秒'
export const money = (cost: unknown) => (known(cost) ? '¥' + cost.toFixed(6) : '—')
export function knownSum(values: unknown[]) {
  const available = values.filter(known)
  return available.length ? available.reduce((sum, part) => sum + part, 0) : null
}
export function usageTokens(value?: StageUsage) {
  if (known(value?.total)) return value.total
  return known(value?.input) && known(value?.output) ? value.input + value.output : null
}
export const modeNames: Record<string, string> = {
  voice: '语音交互',
  mic: '语音交互',
  text: '文本问答',
  recording: '上传录音',
  upload: '上传录音',
  file: '上传录音',
  narration: '合成讲解',
  synthesis: '合成讲解',
  other: '其他',
  unknown: '未记录'
}
export const statusNames: Record<string, string> = {
  completed: '已完成',
  failed: '失败',
  processing: '处理中',
  success: '已完成',
  blocked: '按规则回应',
  pending: '待处理',
  cancelled: '已取消',
  speechFailed: '语音生成失败',
  unknown: '未记录'
}
export const stages = [
  ['recognition', '录音识别', '从提交录音至取得最终转写'],
  ['understanding', '模型响应', '生成请求到模型返回首批文字。整包返回时记录完整请求耗时。'],
  [
    'answerTextGeneration',
    '回答文字生成',
    '模型开始返回正文至最后一批文字的时间。整包返回时无法拆分。'
  ],
  ['synthesis', '语音合成', '各段合成请求的累计处理时间，并行请求分别计时'],
  ['firstSound', '首次出声', '实时语音从结束录音起计，其他模式从提交起计，直到播放器首次播放正文'],
  [
    'voiceOnset',
    '语音首次发声',
    '浏览器实际输出音轨的首个有声窗口；使用 512 个采样点检测，未采集时留空'
  ],
  ['mouthFrameReady', '口型首帧返回', '从本轮计时起点到收到第一帧口型数据，可能为闭口帧'],
  ['mouthFirstOpen', '口型首次开口', '从本轮计时起点到首张已开口画面绘入预览的浏览器帧'],
  ['ready', '完整音频就绪', '实时语音从结束录音起计，其他模式从提交起计，直到完整回答音频可播放']
] as const
export const speechPartNames: Record<string, string> = {
  opening: '首段',
  bridge: '衔接段',
  remainder: '余文',
  full: '全文',
  whole: '全文',
  stream: '流式送读'
}
export const costLabels = {
  asr: '录音识别',
  answer: '回答生成',
  related: '相关问题',
  speech: '语音合成',
  review: '内容复核'
}
export function turnAnalysis(row: Pick<GuideAnalysisTurn, 'trace'>): TurnAnalytics {
  const info = row.trace?.analytics || {}
  const generated = row.trace?.steps?.find((s) => s.stage === '回答生成')
  return {
    ...info,
    understanding: info.understanding ?? generated?.durationMs,
    audioMs: info.audioMs ?? row.trace?.audio?.durationMs,
    usage:
      info.usage ??
      (generated && (known(generated.inputTokens) || known(generated.outputTokens))
        ? { input: generated.inputTokens, output: generated.outputTokens }
        : undefined)
  }
}
export interface ChartPart {
  label: string
  value?: number | null
}
export function usageBreakdown(analysis: TurnAnalytics) {
  const { usage, relatedUsage, asrUsage } = analysis
  const text = [usage, relatedUsage]
  const tokens: ChartPart[] = [
    ...(asrUsage
      ? [
          { label: '识别输入', value: asrUsage.input },
          { label: '识别输出', value: asrUsage.output }
        ]
      : []),
    { label: '问答及追问输入', value: knownSum(text.map((s) => s?.input)) },
    { label: '问答及追问输出', value: knownSum(text.map((s) => s?.output)) },
    ...(analysis.reviewUsage
      ? [
          { label: '复核输入', value: analysis.reviewUsage.input },
          { label: '复核输出', value: analysis.reviewUsage.output }
        ]
      : [])
  ]
  const costs = [
    { label: costLabels.asr, value: asrUsage?.cost },
    { label: costLabels.answer, value: usage?.cost },
    { label: costLabels.related, value: relatedUsage?.cost },
    { label: costLabels.speech, value: analysis.speechCost },
    { label: costLabels.review, value: analysis.reviewUsage?.cost }
  ]
  return {
    tokens,
    costs,
    total: knownSum([usage, asrUsage, relatedUsage, analysis.reviewUsage].map(usageTokens)),
    cost: knownSum(costs.map((p) => p.value))
  }
}
