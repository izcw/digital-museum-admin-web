import { nextTick, ref, shallowRef } from 'vue'
import { indexSpeechWords, measureVoicing, spokenAt, type SpokenRange } from './speech-readalong'
export interface GuidePlaybackMetrics {
  [key: `playSegment${number}${'Start' | 'End'}Ms`]: number | undefined
  openingGapMs?: number
  bridgeGapMs?: number
  firstAudioPacket?: number
  packetToFirstSound?: number
  firstAnswerText?: number
  voiceOnset?: number
  firstSoundMs?: number
  readyMs?: number
  playbackEndMs?: number
  playbackMs?: number
  durationMs?: number
}

export interface SpeechAnimation {
  continuous?(): boolean
  prime?(segment: number, seconds?: number): Promise<void>
  ready?(segment: number, seconds: number): boolean
  opening(packet: Blob, segment: number): void
  append(clip: Blob, segment: number): void
  sample(segment: number, seconds: number, rms?: number): void
  hide(): void
  reset(): void
}
export function useGuideSpeechPlayer(
  elapsed: () => number,
  report: (values: GuidePlaybackMetrics) => void,
  state: (value: 'playing' | 'speech' | 'idle') => void,
  failed: (reason: string) => void,
  mouth?: SpeechAnimation
) {
  const audioUrl = ref('')
  const player = ref<HTMLAudioElement>()
  const clips: string[] = []
  const spoken = shallowRef<SpokenRange>()
  type Alignment = {
    text: string
    offset: number
    words?: ReturnType<typeof indexSpeechWords>
    voice?: ReturnType<typeof measureVoicing>
    blob?: Blob
  }
  const alignments: Alignment[] = []
  let archiveAlignment: Alignment | undefined
  let nextOffset: number | undefined = 0
  let animation: number | undefined
  let lastSample = -Infinity
  const durations = new Map<number, number>()
  let index = -1
  let waiting = false
  let lastEndedAt: number | undefined
  let finished = false
  let complete = false
  let replayUrl = ''
  let meterContext: AudioContext | undefined
  let meterTick = 0
  let voiceMeasured = false
  function stopMeter() {
    cancelAnimationFrame(meterTick)
    outputRms = undefined
    if (meterContext) void meterContext.close().catch(() => {})
    meterContext = undefined
  }
  function watchOutput(el: HTMLAudioElement) {
    if (!mouth || meterContext) return
    const source = el as HTMLAudioElement & { captureStream?: () => MediaStream }
    if (!source.captureStream) return
    try {
      const stream = source.captureStream()
      if (!stream.getAudioTracks().length) return
      const ctx = new AudioContext()
      meterContext = ctx
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 512
      ctx.createMediaStreamSource(stream).connect(analyser)
      const values = new Float32Array(analyser.fftSize)
      const sample = () => {
        if (ctx !== meterContext) return
        analyser.getFloatTimeDomainData(values)
        let power = 0
        for (const v of values) power += v * v
        outputRms = Math.sqrt(power / values.length)
        if (measuring && !voiceMeasured && !el.paused && outputRms >= 0.005) {
          voiceMeasured = true
          report({ voiceOnset: elapsed() })
        }
        meterTick = requestAnimationFrame(sample)
      }
      void ctx.resume().then(sample).catch(stopMeter)
    } catch {
      stopMeter()
    }
  }
  let outputRms: number | undefined
  let measuring = false
  let automaticStart = true
  let durationReported = false
  let packetAt: number | undefined
  let started = false
  let ready = false
  let playedMs = 0
  let playingSince: number | undefined
  let waitingForMouth = false
  let generation = 0
  let stream: MediaSource | undefined
  let streamUrl = ''
  let buffer: SourceBuffer | undefined
  let bufferedClips = 0
  let appending = false
  const streamClips: Blob[] = []
  const segmentForChunk: number[] = []
  let openingBytes = 0

  let tracking: AbortController | undefined
  let activeSegment = -1
  const seenSegments = new Set<number>()
  function markSegment(segment: number, at: number) {
    if (!measuring || !started || segment === activeSegment) return
    const values: GuidePlaybackMetrics = {}
    if (activeSegment >= 0) values[`playSegment${activeSegment + 1}EndMs`] = at
    activeSegment = segment
    if (segment >= 0 && !seenSegments.has(segment)) {
      seenSegments.add(segment)
      values[`playSegment${segment + 1}StartMs`] = at
    }
    if (Object.keys(values).length) report(values)
  }
  let joined = 0
  const gaps = [0, 0]
  function trackJoins(el: HTMLAudioElement) {
    if (!measuring || tracking || !stream) return
    tracking = new AbortController()
    const options = { signal: tracking.signal }
    let waitingAt = 0,
      boundary = -1
    el.addEventListener(
      'waiting',
      () => {
        if (!started || waitingAt) return
        let end = 0
        for (let i = 0; i < Math.min(clips.length, 2); i++) {
          const duration = durations.get(i)
          if (!duration) break
          end += duration
          if (Math.abs(el.currentTime - end) < 0.12) {
            if (activeSegment === i) markSegment(-1, elapsed())
            waitingAt = performance.now()
            boundary = i
            break
          }
        }
      },
      options
    )
    el.addEventListener(
      'playing',
      () => {
        if (boundary >= 0) gaps[boundary] += performance.now() - waitingAt
        waitingAt = 0
        boundary = -1
      },
      options
    )
    for (const event of ['seeking', 'pause', 'ratechange'])
      el.addEventListener(event, () => tracking?.abort(), options)
  }
  async function pumpStream() {
    const target = buffer
    const media = stream
    if (!target || !media || appending || media.readyState !== 'open') return
    const clip = streamClips[bufferedClips]
    if (!clip) {
      if (finished) media.endOfStream()
      return
    }
    appending = true
    try {
      const bytes = await clip.arrayBuffer()
      if (target === buffer) target.appendBuffer(bytes)
    } catch {
      if (target === buffer) playbackError()
    }
  }
  function startStream() {
    const media = new MediaSource()
    stream = media
    media.addEventListener(
      'sourceopen',
      () => {
        if (media !== stream || buffer) return
        try {
          const target = media.addSourceBuffer('audio/mpeg')
          buffer = target
          target.mode = 'sequence'
          target.addEventListener('error', () => {
            if (target === buffer) playbackError()
          })
          target.addEventListener('updateend', () => {
            if (target !== buffer) return
            const segment = segmentForChunk[bufferedClips++]
            if (target.buffered.length) {
              const end = target.buffered.end(target.buffered.length - 1)
              let prior = 0
              for (let i = 0; i < segment; i++) prior += durations.get(i) || 0
              durations.set(segment, end - prior)
            }
            appending = false
            readyAudio()
            void pumpStream()
          })
          void pumpStream()
        } catch {
          playbackError()
        }
      },
      { once: true }
    )
    streamUrl = URL.createObjectURL(media)
  }

  function stopHighlight() {
    mouth?.hide()
    if (animation !== undefined) cancelAnimationFrame(animation)
    animation = undefined
    lastSample = -Infinity
    spoken.value = undefined
  }
  async function bufferMouth(el: HTMLAudioElement, segment: number, position: number) {
    if (waitingForMouth || !mouth?.prime) return
    const version = generation
    waitingForMouth = true
    el.pause()
    mouth.hide()
    try {
      await mouth.prime(segment, position)
      if (version !== generation || activeElement() !== el) return
      waitingForMouth = false
      await el.play()
    } catch (err) {
      if (version !== generation) return
      release()
      finished = true
      state('idle')
      failed(err instanceof Error ? err.message : '口型缓冲失败')
    }
  }
  function updateHighlight(now: number) {
    animation = undefined
    const el = activeElement()
    if (!el || el.paused || el.ended) return stopHighlight()
    if (!mouth && now - lastSample < 32) {
      animation = requestAnimationFrame(updateHighlight)
      return
    }
    lastSample = now
    let segmentIndex = Math.max(0, index)
    let alignment = alignments[index]
    let position = el.currentTime
    let duration = el.duration
    if (stream && index >= 0) {
      for (let i = 0; i < durations.size; i++) {
        const length = durations.get(i)!
        if (position < length || i === durations.size - 1) {
          if (measuring && tracking && !tracking.signal.aborted && i > joined && i <= 2) {
            joined = i
            report(
              i === 1 ? { openingGapMs: Math.round(gaps[0]) } : { bridgeGapMs: Math.round(gaps[1]) }
            )
          }
          // A waiting event can close the previous segment before the media cursor advances.
          if (
            !el.seeking &&
            !tracking?.signal.aborted &&
            (activeSegment >= 0 || !seenSegments.has(i))
          )
            markSegment(i, elapsed())
          segmentIndex = i
          alignment = alignments[i]
          duration = length
          break
        }
        position -= length
      }
    }
    if (index < 0 && archiveAlignment) {
      alignment = archiveAlignment
      // After continuous playback the archive contains the same ordered clips.
      // Reuse their measured durations and waveforms for native replay/seek.
      if (durations.size === alignments.length) {
        let start = 0
        for (let i = 0; i < alignments.length; i++) {
          const length = durations.get(i)!
          if (position < start + length) {
            segmentIndex = i
            alignment = alignments[i]
            position -= start
            duration = length
            break
          }
          start += length
        }
      }
    }
    if (mouth) {
      let lipPosition = position
      if (mouth.continuous?.()) {
        lipPosition = el.currentTime
        if (!stream && index > 0) {
          for (let i = 0; i < index; i++) lipPosition += durations.get(i) ?? 0
        }
      }
      if (mouth.prime && mouth.ready && !mouth.ready(segmentIndex, lipPosition) && !el.seeking) {
        void bufferMouth(el, segmentIndex, lipPosition)
        return
      }
      mouth.sample(segmentIndex, lipPosition, outputRms)
    }
    if (!alignment?.text) {
      spoken.value = undefined
      if (mouth || stream) animation = requestAnimationFrame(updateHighlight)
      return
    }
    if (
      !el.seeking &&
      el.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA &&
      Number.isFinite(duration) &&
      duration > 0
    ) {
      alignment.words ??= indexSpeechWords(alignment.text, alignment.offset)
      const blob = alignment.blob
      alignment.blob = undefined
      if (
        blob &&
        blob.size < 8 * 1024 * 1024 &&
        duration < 180 &&
        typeof OfflineAudioContext !== 'undefined'
      ) {
        // Decode only once, after playback has started. Low-rate mono suffices for pauses.
        const entry = alignment
        const version = generation
        void blob
          .arrayBuffer()
          .then(async (bytes) => {
            if (version !== generation) return
            const decoder = new OfflineAudioContext(1, 1, 8000)
            const decoded = await decoder.decodeAudioData(bytes)
            if (version === generation)
              entry.voice = measureVoicing(decoded.getChannelData(0), decoded.sampleRate)
          })
          .catch(() => {
            /* Audio duration still provides a usable estimate. */
          })
      }
      const range = spokenAt(alignment.words, position, duration, alignment.voice)
      const current = spoken.value
      if (
        range?.start !== current?.start ||
        range?.end !== current?.end ||
        range?.progress !== current?.progress
      )
        spoken.value = range
    } else spoken.value = undefined
    animation = requestAnimationFrame(updateHighlight)
  }

  function stopClock() {
    if (playingSince === undefined) return
    playedMs += performance.now() - playingSince
    playingSince = undefined
    if (measuring) report({ playbackMs: Math.round(playedMs) })
  }
  function discardClips() {
    stopMeter()
    voiceMeasured = false
    mouth?.reset()
    markSegment(-1, elapsed())
    seenSegments.clear()
    generation++
    waitingForMouth = false
    stopHighlight()
    alignments.length = 0
    nextOffset = 0
    archiveAlignment = undefined
    stopClock()
    player.value?.pause()
    tracking?.abort()
    tracking = undefined
    joined = gaps[0] = gaps[1] = 0
    stream = buffer = undefined
    if (streamUrl) URL.revokeObjectURL(streamUrl)
    streamUrl = ''
    bufferedClips = 0
    appending = false
    streamClips.length = 0
    segmentForChunk.length = 0
    openingBytes = 0
    audioUrl.value = ''
    for (const url of clips.splice(0)) URL.revokeObjectURL(url)
    durations.clear()
    index = -1
    lastEndedAt = undefined
    waiting = finished = ready = false
    complete = false
    automaticStart = true
    durationReported = false
    replayUrl = ''
  }
  function release() {
    discardClips()
    packetAt = undefined
    measuring = started = false
    playedMs = 0
  }
  function begin(measure: boolean) {
    release()
    measuring = measure
  }
  function activeElement() {
    const el = player.value
    return audioUrl.value && el?.currentSrc === audioUrl.value ? el : undefined
  }
  async function playClip(position: number) {
    stopHighlight()
    const currentGeneration = generation
    waiting = false
    index = position
    const url = (audioUrl.value = streamUrl || clips[position])
    await nextTick()
    if (currentGeneration !== generation || audioUrl.value !== url) return
    try {
      if (player.value) trackJoins(player.value)
      if (mouth?.prime) {
        try {
          await mouth.prime(position)
        } catch (err) {
          if (currentGeneration !== generation) return
          release()
          finished = true
          state('idle')
          failed(err instanceof Error ? err.message : '口型未就绪')
          return
        }
        if (currentGeneration !== generation || audioUrl.value !== url) return
      }
      await player.value?.play()
    } catch (e) {
      if (currentGeneration !== generation || audioUrl.value !== url) return
      if (e instanceof DOMException && e.name === 'NotAllowedError') {
        // The listener can still use the native play control. Its delay is not model latency.
        automaticStart = false
        state('idle')
      } else if (!(e instanceof DOMException && e.name === 'AbortError')) playbackError()
    }
  }
  function append(clip: Blob, text?: string, packet = false) {
    if (finished) return
    const canStream =
      clip.type === 'audio/mpeg' &&
      typeof MediaSource !== 'undefined' &&
      MediaSource.isTypeSupported('audio/mpeg')
    if (packet && !canStream) return
    if (measuring && !started && packetAt === undefined) packetAt = elapsed()
    const segment = clips.length
    if (!segment && !stream && canStream) startStream()
    if (!packet && openingBytes > clip.size) return playbackError()
    if (!openingBytes) {
      alignments.push({ text: nextOffset === undefined ? '' : text || '', offset: nextOffset ?? 0 })
    }
    let bytes = clip
    if (packet) {
      mouth?.opening(clip, segment)
      openingBytes += clip.size
    } else {
      if (openingBytes) bytes = clip.slice(openingBytes)
      openingBytes = 0
      if (text && nextOffset !== undefined && !alignments[segment].text)
        alignments[segment].text = text
      alignments[segment].blob = clip
      mouth?.append(clip, segment)
      const segmentText = alignments[segment].text
      nextOffset =
        nextOffset === undefined || !segmentText ? undefined : nextOffset + segmentText.length
      clips.push(URL.createObjectURL(clip))
    }
    if (stream && bytes.size) {
      streamClips.push(bytes)
      segmentForChunk.push(segment)
      void pumpStream()
    }
    if (index < 0 || waiting) void playClip(index + 1)
  }
  function readyAudio() {
    const el = activeElement()
    if (index < 0 || !el || el.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return
    if (!stream && Number.isFinite(el.duration) && el.duration > 0)
      durations.set(index, el.duration)
    if (!measuring) return
    if (!finished || !complete) return
    if (!ready) {
      ready = true
      report({ readyMs: elapsed() })
    }
    if (!durationReported && durations.size === clips.length) {
      durationReported = true
      report({ durationMs: Math.round([...durations.values()].reduce((a, b) => a + b, 0) * 1000) })
    }
  }
  function playing() {
    if (!activeElement()) return
    if (player.value) watchOutput(player.value)
    if (animation === undefined) animation = requestAnimationFrame(updateHighlight)
    state('playing')
    if (!measuring) return
    const at = elapsed()
    if (!started && automaticStart) {
      report({
        firstSoundMs: at,
        firstAudioPacket: packetAt,
        packetToFirstSound: packetAt === undefined ? undefined : at - packetAt
      })
      started = true
    }
    if (!stream || !seenSegments.size) markSegment(index, at)
    playingSince ??= performance.now()
  }
  function endPlaylist() {
    stopMeter()
    if (measuring && started && complete && lastEndedAt !== undefined)
      report({ playbackEndMs: lastEndedAt })
    waiting = false
    measuring = false
    state('idle')
    // Subsequent replays use the complete archive without another synthesis request.
    if (clips.length > 1 && replayUrl) {
      if (nextOffset !== undefined)
        archiveAlignment = { text: alignments.map((a) => a.text).join(''), offset: 0 }
      for (const url of clips.splice(0)) URL.revokeObjectURL(url)
      audioUrl.value = replayUrl
      index = -1
    } else if (clips.length > 1) {
      // Allow manual replay of all delivered segments after a partial failure.
      index = 0
      audioUrl.value = clips[0]
    }
  }
  function pauseAudio(ended = false) {
    if (!activeElement()) return
    if (waitingForMouth && !ended) {
      stopClock()
      return
    }
    if (ended) markSegment(-1, elapsed())
    stopHighlight()
    stopClock()
    if (!ended) {
      state('idle')
      return
    }
    lastEndedAt = elapsed()
    if (stream) endPlaylist()
    else if (index >= 0 && index + 1 < clips.length) void playClip(index + 1)
    else if (finished) endPlaylist()
    else {
      waiting = true
      state('speech')
    }
  }
  function finish(archiveUrl: string, archived = Boolean(archiveUrl)) {
    finished = true
    complete = archived
    replayUrl = archiveUrl
    if (stream) void pumpStream()
    if (complete) readyAudio()
    if (waiting || !clips.length) endPlaylist()
  }
  function playbackError() {
    if (!activeElement()) return
    release()
    finished = true
    state('idle')
    failed('浏览器无法播放这段语音，可以从本轮记录重新播放。')
  }
  function recordingClock() {
    const el = activeElement()
    if (!el || el.paused || el.ended) return undefined
    let t = el.currentTime
    if (!stream) {
      for (let i = 0; i < index; i++) {
        const length = durations.get(i)
        if (length === undefined) return undefined
        t += length
      }
    }
    return t
  }
  return {
    recordingClock,
    spoken,
    audioUrl,
    player,
    begin,
    append,
    discardClips,
    finish,
    release,
    readyAudio,
    playing,
    pauseAudio,
    playbackError
  }
}
