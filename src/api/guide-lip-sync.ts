// OpenLipSync v1 is shared by the debug host and its replay iframe. Each clip starts at 0 ms.
export interface LipPacket {
  pending?: boolean
  version?: number
  engineVersion?: string
  neutral?: number[][]
  language?: string
  phonetics?: boolean
  startMs?: number
  stepMs?: number
  frames?: unknown[]
  done?: boolean
  error?: boolean
}

export interface LipSample {
  segment: number
  timeMs: number
  pose?: { gap: number; spread: number; purse: number }
}

export async function monoPcm(buffer: AudioBuffer) {
  let mono = buffer
  if (buffer.sampleRate !== 16000 || buffer.numberOfChannels !== 1) {
    const context = new OfflineAudioContext(
      1,
      Math.max(1, Math.round(buffer.duration * 16000)),
      16000
    )
    const source = context.createBufferSource()
    source.buffer = buffer
    source.connect(context.destination)
    source.start()
    mono = await context.startRendering()
  }
  return Int16Array.from(mono.getChannelData(0), (v) =>
    Math.round(32767 * Math.min(1, Math.max(-1, v)))
  )
}

export async function requestSpeechTrack(
  url: string,
  pcm: Int16Array,
  text: string,
  language: string,
  signal: AbortSignal,
  receive: (packet: LipPacket) => void
) {
  if (!pcm.length || pcm.length > 1920000) throw new Error('音频长度超出单次分析范围')
  const form = new FormData()
  form.set('pcm', new Blob([pcm.slice().buffer]), 'voice.pcm')
  form.set('language', language)
  form.set('text', text.slice(0, 4096))
  const response = await fetch(url, {
    method: 'POST',
    credentials: 'include',
    body: form,
    signal: AbortSignal.any([signal, AbortSignal.timeout(45000)])
  })
  if (!response.ok || !response.body) throw new Error('无法读取口型轨迹')
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  let rest = ''
  try {
    for (;;) {
      const { done, value } = await reader.read()
      signal.throwIfAborted()
      const lines = (rest + (value ?? '')).split('\n')
      rest = done ? '' : lines.pop() || ''
      for (const line of lines) {
        if (!line.trim()) continue
        const packet: LipPacket = JSON.parse(line)
        if (packet.error) throw new Error('口型分析暂不可用')
        receive(packet)
        if (packet.done) return
      }
      if (done || rest.length > 1024 * 1024) throw new Error('口型轨迹中断')
    }
  } finally {
    await reader.cancel().catch(() => {})
    reader.releaseLock()
  }
}

// Acoustic safety net for a cold/missing worker. Always use the SDK's pose renderer;
// absence of signal should keep the actor's original closed mouth.
export function estimatePose(timeMs: number, samples?: Int16Array, rms = 0) {
  let crossings = 0
  if (samples) {
    const center = Math.round(timeMs * 16)
    const start = Math.max(0, center - 240)
    const end = Math.min(samples.length, center + 400)
    let sum = 0
    for (let i = start; i < end; i++) {
      sum += samples[i] * samples[i]
      if (i > start && samples[i] * samples[i - 1] < 0) crossings++
    }
    rms = Math.sqrt(sum / Math.max(1, end - start)) / 32768
    crossings /= Math.max(1, end - start)
  }
  const voiced = Math.min(1, Math.max(0, (rms - 0.003) / 0.12))
  const hiss = Math.min(1, Math.max(0, (crossings - 0.11) * 5))
  return {
    gap: 0.22 * Math.sqrt(voiced) * (1 - 0.7 * hiss),
    spread: 1 + 0.06 * hiss,
    purse: 0.016 * voiced * (1 - hiss)
  }
}
