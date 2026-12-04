import { nextTick, ref, shallowRef } from 'vue'
import { indexSpeechWords, measureVoicing, spokenAt, type SpokenRange } from './speech-readalong'
export interface GuidePlaybackMetrics {
  firstAnswerText?: number
  firstSoundMs?: number
  readyMs?: number
  playbackMs?: number
  durationMs?: number
}

export function useGuideSpeechPlayer(
  elapsed: () => number,
  report: (values: GuidePlaybackMetrics) => void,
  state: (value: 'playing' | 'speech' | 'idle') => void,
  failed: (reason: string) => void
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
  let finished = false
  let complete = false
  let replayUrl = ''
  let measuring = false
  let automaticStart = true
  let durationReported = false
  let started = false
  let ready = false
  let playedMs = 0
  let playingSince: number | undefined
  let generation = 0

  function stopHighlight() {
    if (animation !== undefined) cancelAnimationFrame(animation)
    animation = undefined
    lastSample = -Infinity
    spoken.value = undefined
  }
  function updateHighlight(now: number) {
    animation = undefined
    const el = activeElement()
    if (!el || el.paused || el.ended) return stopHighlight()
    if (now - lastSample < 32) {
      animation = requestAnimationFrame(updateHighlight)
      return
    }
    lastSample = now
    let alignment = alignments[index]
    let position = el.currentTime
    let duration = el.duration
    if (index < 0 && archiveAlignment) {
      alignment = archiveAlignment
      // After continuous playback the archive contains the same ordered clips.
      // Reuse their measured durations and waveforms for native replay/seek.
      if (durations.size === alignments.length) {
        let start = 0
        for (let i = 0; i < alignments.length; i++) {
          const length = durations.get(i)!
          if (position < start + length) {
            alignment = alignments[i]
            position -= start
            duration = length
            break
          }
          start += length
        }
      }
    }
    if (!alignment?.text) return stopHighlight()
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
    generation++
    stopHighlight()
    alignments.length = 0
    nextOffset = 0
    archiveAlignment = undefined
    stopClock()
    player.value?.pause()
    audioUrl.value = ''
    for (const url of clips.splice(0)) URL.revokeObjectURL(url)
    durations.clear()
    index = -1
    waiting = finished = ready = false
    complete = false
    automaticStart = true
    durationReported = false
    replayUrl = ''
  }
  function release() {
    discardClips()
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
    const url = (audioUrl.value = clips[position])
    await nextTick()
    if (currentGeneration !== generation || audioUrl.value !== url) return
    try {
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
  function append(clip: Blob, text?: string) {
    if (finished) return
    alignments.push({
      text: nextOffset === undefined ? '' : text || '',
      offset: nextOffset ?? 0,
      blob: clip
    })
    nextOffset = nextOffset === undefined || !text ? undefined : nextOffset + text.length
    clips.push(URL.createObjectURL(clip))
    if (index < 0 || waiting) void playClip(index + 1)
  }
  function readyAudio() {
    const el = activeElement()
    if (index < 0 || !el || el.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return
    if (Number.isFinite(el.duration) && el.duration > 0) durations.set(index, el.duration)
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
    if (animation === undefined) animation = requestAnimationFrame(updateHighlight)
    state('playing')
    if (!measuring) return
    if (!started && automaticStart) {
      report({ firstSoundMs: elapsed() })
      started = true
    }
    playingSince ??= performance.now()
  }
  function endPlaylist() {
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
    stopHighlight()
    stopClock()
    if (!ended) {
      state('idle')
      return
    }
    if (index >= 0 && index + 1 < clips.length) void playClip(index + 1)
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
  return {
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
