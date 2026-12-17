import type { LipPacket } from '../guide-sdk/lip-audio'
export * from '../guide-sdk/lip-audio'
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
