import { ref } from 'vue'
import type { SpeechAnimation } from './useGuideSpeechPlayer'
import { estimatePose, monoPcm, type LipPacket, type LipSample } from './lip-audio'
export type Message = { run: number } & (
  | { kind: 'reset' }
  | { kind: 'track'; segment: number; packet: LipPacket }
  | { kind: 'sample'; value?: LipSample }
)

export interface AyangAnimation extends SpeechAnimation {
  transcript(text?: string): void
  receive(segment: number, packet: LipPacket): void
}

interface Segment {
  through: number
  packets: LipPacket[]
  done?: boolean
  failed?: boolean
  text?: string
  clip?: Blob
  pcm?: Int16Array
  decoding?: Promise<Int16Array>
  unblock?: () => void
}

export function useGuideMouth(
  send: (message: Message) => void,
  mark: (
    key: 'mouthDriveStart' | 'mouthFrameReady' | 'voiceOnset' | 'mouthFirstOpen',
    at: number
  ) => void,
  language: () => string,
  transport?: {
    driver: () => Promise<{ ready: boolean; engineVersion?: string } | undefined>
    recover: (
      pcm: Int16Array,
      text: string,
      language: string,
      signal: AbortSignal,
      receive: (packet: LipPacket) => void
    ) => Promise<void>
  }
) {
  const error = ref('')
  const driverVersion = ref('')
  const state = ref<'warming' | 'ready' | 'fallback'>('warming')
  let stateVersion = 0
  async function preheat() {
    const token = ++stateVersion
    state.value = 'warming'
    const status = await transport?.driver()
    // A newly received track is more recent evidence than the startup probe.
    if (token === stateVersion) {
      driverVersion.value = status?.engineVersion ?? ''
      state.value = status?.ready ? 'ready' : 'fallback'
    }
  }
  const segments = new Map<number, Segment>()
  let run = 0
  let drawn = false
  let controller = new AbortController()
  let transcript = ''
  let shown: LipSample | undefined

  function ensure(index: number): Segment {
    let segment = segments.get(index)
    if (!segment) {
      if (!segments.size) mark('mouthDriveStart', performance.now())
      segment = { through: 0, packets: [] }
      segments.set(index, segment)
    }
    return segment
  }

  function decode(segment: Segment) {
    const clip = segment.clip!
    return (segment.decoding ??= (async () => {
      const context = new OfflineAudioContext(1, 1, 16000)
      segment.pcm = await monoPcm(await context.decodeAudioData(await clip.arrayBuffer()))
      return segment.pcm
    })())
  }

  function failed(segment: Segment) {
    stateVersion++
    state.value = 'fallback'
    segment.failed = true
    segment.unblock?.()
    error.value = '语音轨迹暂不可用，按音频估算开口'
    if (segment.clip) void decode(segment).catch(() => {})
  }

  function receive(index: number, packet: LipPacket) {
    const segment = ensure(index)
    if (segment.failed || segment.done || packet.pending) return
    if (packet.error) return failed(segment)
    if (packet.done) {
      if (!segment.through) return failed(segment)
      segment.done = true
      segment.unblock?.()
      return
    }
    if (packet.version === 1 && !segment.packets.length && packet.neutral?.length === 40) {
      if (packet.engineVersion) driverVersion.value = packet.engineVersion
      if (packet.phonetics === false && segment.text) error.value = '发音词典不可用，已使用声学轨迹'
    } else if (
      segment.packets.length &&
      packet.startMs === segment.through &&
      packet.stepMs === 20 &&
      Array.isArray(packet.frames) &&
      packet.frames.length
    ) {
      if (!segment.through) {
        stateVersion++
        state.value = 'ready'
        mark('mouthFrameReady', performance.now())
      }
      segment.through += packet.frames.length * packet.stepMs
      if (segment.through >= 80) segment.unblock?.()
    } else return failed(segment)
    segment.packets.push(packet)
    send({ kind: 'track', run, segment: index, packet })
  }

  // A recovered recording has no live NDJSON. Analyse its actual decoded audio once.
  async function recover(segment: Segment, index: number, signal: AbortSignal) {
    try {
      const pcm = await decode(segment)
      signal.throwIfAborted()
      if (!transport) return
      await transport.recover(pcm, segment.text || '', language(), signal, (packet) =>
        receive(index, packet)
      )
    } catch {
      if (!signal.aborted) failed(segment)
    }
  }

  function hide() {
    if (!shown) return
    shown = undefined
    send({ kind: 'sample', run })
  }

  const animation: AyangAnimation = {
    receive,
    transcript(value) {
      transcript = value || ''
    },
    opening() {
      // The API already processes approved MP3 prefixes. Never submit them twice.
    },
    append(clip, index) {
      const live = segments.has(index)
      const segment = ensure(index)
      segment.clip = clip
      segment.text = transcript
      if (!live) void recover(segment, index, controller.signal)
      else if (segment.failed) void decode(segment).catch(() => {})
    },
    async prime(index) {
      const segment = segments.get(index)
      if (!segment || segment.through || segment.failed) return
      // Only a bounded initial runway. The audio clock must never be paused mid-utterance.
      await new Promise<void>((resolve) => {
        const timer = window.setTimeout(
          () => {
            if (segment.clip && !segment.through) void decode(segment).catch(() => {})
            release()
          },
          index === 0 ? 100 : 350
        )
        const release = () => {
          window.clearTimeout(timer)
          segment.unblock = undefined
          resolve()
        }
        segment.unblock = release
      })
    },
    sample(index, seconds, rms) {
      const timeMs = Math.max(0, seconds * 1000)
      const track = segments.get(index)
      const available = track && timeMs < track.through
      const value: LipSample = { segment: index, timeMs, rms }
      if (!available) {
        if (track?.clip && !track.decoding) void decode(track).catch(() => {})
        value.pose = estimatePose(timeMs, track?.pcm, rms)
        if (!value.pose.gap && rms && rms > 0.01) value.pose = estimatePose(timeMs, undefined, rms)
        if (!value.pose.gap) return hide()
      }
      if (shown?.segment === index && shown.timeMs === timeMs && !!shown.pose === !!value.pose)
        return
      shown = value
      send({ kind: 'sample', run, value })
    },
    hide,
    reset() {
      controller.abort()
      for (const segment of segments.values()) segment.unblock?.()
      segments.clear()
      controller = new AbortController()
      drawn = false
      shown = undefined
      transcript = ''
      error.value = ''
      send({ kind: 'reset', run: ++run })
    }
  }

  return {
    animation,
    error,
    preheat,
    driverVersion,
    state,
    sync() {
      send({ kind: 'reset', run })
      for (const [segment, track] of segments)
        for (const packet of track.packets) send({ kind: 'track', run, segment, packet })
      if (shown) send({ kind: 'sample', run, value: shown })
    },
    painted(id: number, at: number) {
      if (!drawn && id === run && Number.isFinite(at)) {
        drawn = true
        mark('mouthFirstOpen', at - performance.timeOrigin)
      }
    }
  }
}
