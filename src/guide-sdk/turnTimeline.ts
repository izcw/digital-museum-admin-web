import { known, speechPartNames, type GuideAnalysisTurn } from './analysis'

export interface TimelineSpan {
  label: string
  start: number
  end: number
  detail: string
}

export interface LiveTurnClock {
  started: number
  micReady?: number
  asrStart?: number
  firstCaption?: number
  asrEnd?: number
  revisions?: number[]
  released?: number
  finished?: number
}

export function noteCaption(clock: LiveTurnClock | undefined, prior: string, next: string) {
  if (clock && next.trim()) clock.firstCaption ??= performance.now()
  if (clock && prior && next !== prior && !next.startsWith(prior)) {
    const revisions = (clock.revisions ??= [])
    if (revisions.length < 80) revisions.push(performance.now())
  }
}

export function turnTimeline(trace: GuideAnalysisTurn['trace'], live?: LiveTurnClock, now = 0) {
  const a = trace?.analytics ?? {}
  const ranges = a.stageRanges ?? {}
  const voice = ['voice', 'mic'].includes(trace?.inputMode ?? '')
  const origin =
    a.timelineOriginAt ??
    (voice ? ranges.recognition?.start : undefined) ??
    Date.parse(trace?.startedAt ?? '')
  const recording = voice ? (a.audioMs ?? trace?.audio?.durationMs ?? 0) : 0
  const until = live?.finished ?? now
  const zero = live
    ? live.released === undefined
      ? 0
      : live.released - live.started
    : Math.max(
        known(recording) ? recording : 0,
        known(origin)
          ? origin - (ranges.asrConnect?.start ?? ranges.liveTranscription?.start ?? origin)
          : 0
      )
  const groups = new Map<string, TimelineSpan[]>()
  function add(
    row: string,
    label: string,
    from: number | undefined,
    to: number | undefined,
    detail = ''
  ) {
    if (
      from === undefined ||
      to === undefined ||
      !Number.isFinite(from) ||
      !Number.isFinite(to) ||
      to < from
    )
      return
    const start = from + zero
    const end = to + zero
    if (start < 0) return
    if (!groups.has(row)) groups.set(row, [])
    groups.get(row)!.push({ label, start, end, detail })
  }
  function server(row: string, label: string, start?: number, end?: number, detail = '') {
    if (known(origin) && known(start) && known(end))
      add(row, label, start - origin, end - origin, detail)
  }
  const segments = Object.entries(a)
    .flatMap(([key, value]) => {
      const match = /^playSegment([1-9]\d{0,2})StartMs$/.exec(key)
      return match && typeof value === 'number' ? [{ index: Number(match[1]), start: value }] : []
    })
    .sort((x, y) => x.index - y.index)
  if (live) {
    const at = (t: number) => t - live.started - zero
    add('麦克风准备', '开启麦克风', -zero, at(live.micReady ?? until))
    if (live.micReady !== undefined)
      add('录音', '麦克风录音', at(live.micReady), at(live.released ?? until))
    if (live.asrStart !== undefined)
      add('实时转写', '实时转写', at(live.asrStart), at(live.asrEnd ?? until))
    if (live.firstCaption !== undefined)
      add(
        '首条字幕',
        '首条字幕',
        at(live.firstCaption),
        at(live.firstCaption),
        '客户端收到首条字幕'
      )
    for (const [i, time] of (live.revisions ?? []).entries())
      add('字幕纠正', '第 ' + (i + 1) + ' 次纠正', at(time), at(time), '已有字幕发生修订')
    if (live.released !== undefined) {
      const elapsed = Math.max(0, until - live.released)
      add('响应等待', '松开后等待首声', 0, a.firstSound ?? elapsed, '客户端观测，包含并行处理时间')
      if (!segments.length && known(a.firstSound) && !known(a.playbackEndMs))
        add('播放', '回答播放', a.firstSound, elapsed)
    }
  } else if (known(recording) && recording > 0)
    add('录音', '麦克风录音', -recording, 0, '采集到的音频时长')
  if (
    !live?.firstCaption &&
    known(ranges.liveTranscription?.start) &&
    known(a.firstCaptionFromAudioMs)
  ) {
    const first = ranges.liveTranscription.start + a.firstCaptionFromAudioMs
    server('首条字幕', '首条字幕', first, first, '服务端收到首条字幕')
  }
  const requestStart = Date.parse(trace?.startedAt ?? '')
  if (known(requestStart)) {
    for (const [label, offset] of [
      ['模型首字', a.providerFirstTextMs],
      ['首段候选', a.openingCandidateMs],
      ['首段获准', a.openingApprovedMs],
      ['提问审核完成', a.inputReviewEndMs],
      ['回答审核完成', a.fullReviewEndMs]
    ] as const) {
      if (known(offset)) server(label, label, requestStart + offset, requestStart + offset)
    }
  }
  for (const [key, label] of [
    ['asrConnect', '转写连接'],
    ...(!live?.asrStart ? [['liveTranscription', '实时转写']] : []),
    ...(!live?.revisions?.length ? [['transcriptRevision', '字幕纠正']] : []),
    ['recognition', '语音转写'],
    ['understanding', '模型响应'],
    ['answerTextGeneration', '回答生成']
  ]) {
    const r = ranges[key]
    if (r)
      for (const part of r.segments?.length ? r.segments : [r])
        server(label, label, part.start, part.end)
  }
  const steps = [...(trace?.steps ?? [])].sort(
    (x, y) => Date.parse(x.startedAt ?? '') - Date.parse(y.startedAt ?? '')
  )
  const reviewSteps = steps.filter((s) => /分段|首段/.test(s.stage) && /审核/.test(s.stage))
  for (const step of steps) {
    const start = Date.parse(step.startedAt ?? '')
    const range =
      step.stage === '语音转写'
        ? ranges.recognition
        : step.stage === '回答生成'
          ? ranges.answerTextGeneration
          : undefined
    if (range?.start === start && range.end === start + (step.durationMs ?? 0)) continue
    const n = reviewSteps.indexOf(step)
    const row =
      n < 0 ? step.stage : reviewSteps.length === 1 ? '分段审核' : '分段审核 · 第' + (n + 1) + '段'
    server(
      row,
      step.stage,
      start,
      start + (step.durationMs ?? 0),
      [
        step.model,
        step.status === 'failed' ? '失败' : '',
        known(step.durationMs) ? '' : '仅记录开始时刻'
      ]
        .filter(Boolean)
        .join(' · ')
    )
  }
  const synthParts = a.synthesisParts ?? []
  for (const [i, p] of synthParts.entries()) {
    const suffix = synthParts.length > 1 ? ' · 第' + (i + 1) + '段' : ''
    if (
      p.dispatched === false ||
      (p.dispatched === undefined && !known(p.durationMs) && p.status !== 'success')
    )
      continue
    if (known(p.queueMs) && p.queueMs > 0 && known(p.startedAt))
      server(
        '合成排队' + suffix,
        (speechPartNames[p.kind] ?? p.kind) + '排队',
        p.startedAt - p.queueMs,
        p.startedAt
      )
    server(
      '语音合成' + suffix,
      (speechPartNames[p.kind] ?? p.kind) + '合成',
      p.startedAt,
      p.endedAt,
      p.discarded ? '预合成未采用' : ''
    )
  }
  if (![...groups.keys()].some((k) => k === '语音合成' || k.startsWith('语音合成 · ')))
    server('语音合成', '语音合成', ranges.synthesis?.start, ranges.synthesis?.end)
  const textRows = new Set<string>()
  for (const [i, part] of (a.answerTextParts ?? []).entries()) {
    const absolute =
      part.readyAt ??
      (known(requestStart) && known(part.readyMs) ? requestStart + part.readyMs : undefined)
    const time = known(absolute) && known(origin) ? absolute - origin : part.readyMs
    if (!known(time)) continue
    const label = i === 0 ? '首段文字' : part.kind === 'bridge' ? '衔接段文字' : '其余文字'
    textRows.add(label)
    const details = [
      '服务端文字就绪',
      known(part.chars) ? part.chars + ' 字' : '',
      i === 0 && known(a.firstAnswerText) ? '客户端首段文字 ' + a.firstAnswerText + ' 毫秒' : ''
    ]
      .filter(Boolean)
      .join(' · ')
    add(label, '第 ' + (i + 1) + ' 段文字', time, time, details)
  }
  for (const [label, time] of [
    ['首段文字', groups.has('首段文字') ? undefined : a.firstAnswerText],
    ['音频首包', a.firstAudioPacket],
    ['音频就绪', a.ready]
  ] as const) {
    if (known(time)) add(label, label, time, time, '客户端记录的发生时刻')
  }
  add('口型驱动', '音频解码与首帧推理', a.mouthDriveStart, a.mouthFrameReady)
  add('口型首帧', '口型首帧返回', a.mouthFrameReady, a.mouthFrameReady)
  add('语音发声', '首个有声采样窗口', a.voiceOnset, a.voiceOnset)
  add('首次开口', '首次开口画面', a.mouthFirstOpen, a.mouthFirstOpen)
  for (const [i, segment] of segments.entries()) {
    const end = a[`playSegment${segment.index}EndMs`]
    const ongoing =
      live?.released !== undefined && live.finished === undefined && i === segments.length - 1
    const row =
      segments.length === 1 && segment.index === 1 ? '播放' : '播放 · 第' + segment.index + '段'
    add(
      row,
      '第 ' + segment.index + ' 段播放',
      segment.start,
      end ?? (ongoing ? Math.max(segment.start, until - live!.released!) : segment.start),
      segment.index === 1 && known(a.firstSound) ? '首次出声 ' + a.firstSound + ' 毫秒' : ''
    )
  }
  if (!segments.length && known(a.firstSound) && known(a.playbackEndMs))
    add('播放', '回答播放', a.firstSound, a.playbackEndMs, '首次出声至播放结束，含段间等待')
  if (known(a.firstSound) && !groups.has('播放') && !groups.has('播放 · 第1段'))
    add('首次出声', '首次出声', a.firstSound, a.firstSound, '客户端记录的发生时刻')
  const stageRows = Array.from(groups, ([label, spans]) => ({
    label,
    spans: spans.sort((a, b) => a.start - b.start || a.end - b.end)
  }))
  // Order phase blocks by their earliest observation; keep segment rows in sequence inside each block.
  const blocks = new Map<string, typeof stageRows>()
  for (const row of stageRows) {
    const key = textRows.has(row.label) ? '文字分段' : row.label.split(' · 第')[0]
    const block = blocks.get(key)
    if (block) block.push(row)
    else blocks.set(key, [row])
  }
  const earliest = (block: typeof stageRows) => Math.min(...block.map((row) => row.spans[0].start))
  const rows = [...blocks.values()].sort((x, y) => earliest(x) - earliest(y)).flat()
  const total = Math.max(0, ...rows.flatMap((r) => r.spans.map((s) => s.end)))
  return {
    rows,
    total,
    complete: known(a.playbackEndMs) && (segments.length > 0 || groups.has('播放')),
    zero
  }
}
