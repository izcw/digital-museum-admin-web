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
  rms?: number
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
