import { uiText } from '@/locales/labels'
import type { MouthEvent } from '@/api/guide-debug'
import { ref } from 'vue'
import { apiServerRequest } from '@/api/auth'
import type { SpeechAnimation } from '@/guide-sdk/useGuideSpeechPlayer'

export const ayangMouthApi = '/ai-debug/guides/zhi-jin/mouth/'
interface MouthFrame {
  gpuPatch?: boolean
  open?: boolean
  run?: number
  pts: number
  png?: string
}

export interface AyangAnimation extends SpeechAnimation {
  weights(): string
  motion(): string
  receive(event: MouthEvent): void
}
export function useAyangMouth(
  send: (frame?: MouthFrame) => void,
  mark: (
    key: 'mouthDriveStart' | 'mouthFrameReady' | 'voiceOnset' | 'mouthFirstOpen',
    at: number
  ) => void,
  motion: () => string,
  weights = () => 'tuned'
) {
  let run = 0,
    drawn = false
  const error = ref('')
  const complete = new Set<number>()
  const frames = new Map<number, MouthFrame[]>()
  function playbackFrame(track: number, seconds: number) {
    // The continuous DH output trails the corresponding acoustic event by two frames.
    const lead = streamed && !frames.get(track)?.[0]?.gpuPatch ? 2 : 0
    const index = Math.max(0, Math.floor(seconds * 25) + lead)
    return complete.has(track)
      ? Math.min(index, Math.max(0, (frames.get(track)?.length ?? 1) - 1))
      : index
  }
  let controller = new AbortController()
  let pending = Promise.resolve()
  let opening: Blob[] = []
  const pendingPrefixes = new Set<number>()
  const coveredFrames = new Map<number, number>()
  let streamed = false
  let lastArrival = 0
  let frameInterval = 40
  let recoveryFrames = 10
  let openingSize = 0
  let nextPose = 0
  let shown: MouthFrame | undefined
  function display(value?: MouthFrame) {
    if (shown === value) return
    shown = value
    send(value)
  }
  async function prepare(clip: Blob) {
    const decoder = new OfflineAudioContext(1, 1, 16000)
    const decoded = await decoder.decodeAudioData(await clip.arrayBuffer())
    return decoded.getChannelData(0)
  }
  function enqueue(clip: Blob, segment: number, signal: AbortSignal, preview = false) {
    const prepared = prepare(clip)
    void prepared.catch(() => {})
    return pending.then(async () => {
      const data = await prepared
      signal.throwIfAborted()
      await render(data, segment, signal, preview)
    })
  }
  async function render(all: Float32Array, segment: number, signal: AbortSignal, preview: boolean) {
    mark('mouthDriveStart', performance.now())
    const action = motion()
    // Partial MP3s can end on a short frame. Recompute the join with acoustic context.
    const covered = coveredFrames.get(segment) ?? 0
    const startFrame = Math.max(0, covered - 8)
    const samples = all.subarray(startFrame * 640)
    if (!samples.length) return
    if (samples.length > 1920000) throw new Error(uiText('单段口型音频超过两分钟'))
    const pcm = Int16Array.from(samples, (v) => Math.round(Math.max(-1, Math.min(1, v)) * 32767))
    const form = new FormData()
    form.set('pcm', new Blob([pcm.buffer]), 'voice.pcm')
    form.set('motion', action)
    form.set('offset', String(nextPose + startFrame))
    if (!preview) nextPose += Math.round(all.length / 640)
    const request = () =>
      fetch(apiServerRequest.getUri({ url: ayangMouthApi + 'render' }), {
        method: 'POST',
        credentials: 'include',
        headers: { 'X-Guide-Mouth-Weights': weights() },
        body: form,
        signal
      })
    let res = await request()
    for (let retry = 0; [409, 503].includes(res.status) && retry < 2; retry++) {
      await res.body?.cancel()
      await new Promise((resolve) => setTimeout(resolve, 350 * (retry + 1)))
      signal.throwIfAborted()
      res = await request()
    }
    if (!res.ok || !res.body)
      throw new Error(
        (await res.json().catch(() => null))?.message || '未收到口型画面（HTTP ' + res.status + '）'
      )
    const track: MouthFrame[] = frames.get(segment) || []
    frames.set(segment, track)
    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
    let rest = '',
      finished = false
    try {
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        const lines = (rest + value).split('\n')
        rest = lines.pop() || ''
        for (const line of lines) {
          const f = JSON.parse(line)
          if (f.done) finished = true
          else {
            signal.throwIfAborted()
            mark('mouthFrameReady', performance.now())
            f.run = run
            const i = startFrame + Math.round(f.pts * 25)
            if (i >= covered || !track[i]) {
              track[i] = f
              f.pts = i / 25
            }
          }
        }
      }
      if (!finished) throw new Error(uiText('口型推理中断'))
      if (!preview) complete.add(segment)
      if (preview) coveredFrames.set(segment, Math.max(covered, track.length - 2))
    } finally {
      reader.releaseLock()
    }
  }
  const animation: AyangAnimation = {
    weights,
    motion,
    continuous: () => streamed,
    receive(event) {
      if (event.type === 'mouth-start') {
        streamed = true
        mark('mouthDriveStart', performance.now())
      } else if (streamed && event.type === 'mouth-frame') {
        const time = performance.now()
        const i = Math.round(event.frame.pts * 25)
        const track = frames.get(0) ?? []
        if (!track.length) mark('mouthFrameReady', time)
        if (lastArrival)
          frameInterval = 0.85 * frameInterval + 0.15 * Math.min(250, time - lastArrival)
        lastArrival = time
        track[i] = { ...event.frame, run }
        frames.set(0, track)
      } else if (streamed && event.type === 'mouth-end') complete.add(0)
      else if (event.type === 'mouth-error') error.value = '本轮连续口型驱动中断'
    },
    opening(packet, segment) {
      if (streamed) return
      opening.push(packet)
      openingSize += packet.size
      if (pendingPrefixes.has(segment) || openingSize < (coveredFrames.has(segment) ? 4096 : 1536))
        return
      pendingPrefixes.add(segment)
      const signal = controller.signal
      const prefix = new Blob(opening, { type: 'audio/mpeg' })
      openingSize = 0
      pending = enqueue(prefix, segment, signal, true)
        .catch(() => {})
        .finally(() => {
          if (!signal.aborted) pendingPrefixes.delete(segment)
        })
    },
    append(clip, segment) {
      if (streamed) return
      opening = []
      openingSize = 0
      const signal = controller.signal
      pending = enqueue(clip, segment, signal).catch((e) => {
        if (!signal.aborted) {
          error.value = e instanceof Error ? e.message : '口型服务暂不可用'
        }
      })
    },
    ready(segment, seconds) {
      if (streamed) segment = 0
      const i = playbackFrame(segment, seconds)
      const track = frames.get(segment)
      return !!(track?.[i] ?? track?.[i - 1] ?? track?.[i - 2]) || complete.has(segment)
    },
    async prime(segment, seconds = 0) {
      if (streamed) segment = 0
      const signal = controller.signal
      const first = playbackFrame(segment, seconds)
      // Keep a short runway for scheduling variation. A closed-mouth frame is valid.
      const recovery = recoveryFrames
      if (seconds > 0) recoveryFrames = Math.min(50, recoveryFrames * 2)
      let lastCount = frames.get(segment)?.length ?? 0
      let deadline = performance.now() + 6000
      while (!complete.has(segment)) {
        const startup = streamed ? (frameInterval > 40 ? 12 : 8) : 4
        if (frames.get(segment)?.[first + (seconds > 0 ? recovery : startup) - 1]) break
        signal.throwIfAborted()
        const count = frames.get(segment)?.length ?? 0
        if (count > lastCount) {
          lastCount = count
          deadline = performance.now() + 6000
        }
        if (error.value || performance.now() >= deadline) {
          throw new Error(error.value || '口型帧未及时就绪，已停止同步播报')
        }
        await new Promise((resolve) => setTimeout(resolve, 10))
      }
    },
    sample(segment, seconds) {
      if (streamed) segment = 0
      const i = playbackFrame(segment, seconds)
      const track = frames.get(segment)
      // Keep an actual closed frame. Only bridge short transport gaps in this segment.
      display(track?.[i] ?? track?.[i - 1] ?? track?.[i - 2])
    },
    hide() {
      display()
    },
    reset() {
      run++
      streamed = false
      lastArrival = 0
      frameInterval = 40
      drawn = false
      controller.abort()
      controller = new AbortController()
      frames.clear()
      complete.clear()
      pending = Promise.resolve()
      opening = []
      openingSize = 0
      recoveryFrames = 10
      coveredFrames.clear()
      pendingPrefixes.clear()
      nextPose = 0
      error.value = ''
      display()
    }
  }
  return {
    animation,
    error,
    painted(id: number, at: number) {
      if (!drawn && id === run && Number.isFinite(at)) {
        drawn = true
        mark('mouthFirstOpen', at - performance.timeOrigin)
      }
    }
  }
}
