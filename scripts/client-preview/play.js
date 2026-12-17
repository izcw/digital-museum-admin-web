import { watch } from 'vue'
import { readSpeechStream } from '../../src/api/guide-speech-stream'
import { useGuideSpeechPlayer } from '../../src/guide-sdk/useGuideSpeechPlayer'

// The host owns credentials and aborting the HTTP request. One response drives
// captions, motion, audio and mouth samples from the same media clock.
export function createPlayback(page, api) {
  let active,
    run = 0
  function stop() {
    active?.abort()
    active = undefined
  }
  async function play(response, state, startedAt = performance.timeOrigin + performance.now()) {
    const id = state.turn?.turnId
    if (!response.ok || !id || !state.guide) throw Error('请提供本轮问答响应、数字人和轮次标识')
    stop()
    const current = (active = new AbortController())
    const { signal } = current
    const audio = new Audio()
    audio.preload = 'auto'
    const now = () =>
      Math.max(0, Math.round(performance.timeOrigin + performance.now() - startedAt))
    let turn = { ...state.turn },
      phase = 'asking'
    const sync = () => page.update({ ...state, turn, phase })
    sync()
    const drive = (data) => page.mouth({ turnId: id, run, startedAt, ...data })
    const player = useGuideSpeechPlayer(
      now,
      (metrics) => api.metrics?.({ type: 'playback', turnId: id, ...metrics }),
      (value) => {
        phase = value
        sync()
      },
      (message) => api.error(Error(message)),
      {
        reset() {
          run++
          drive({ kind: 'reset' })
        },
        opening() {},
        append() {},
        sample(segment, seconds) {
          drive({
            kind: 'sample',
            clock: player.recordingClock(),
            value: { segment, timeMs: seconds * 1000 }
          })
        },
        hide() {
          drive({ kind: 'sample' })
        }
      }
    )
    player.player.value = audio
    const unwatch = watch(
      player.audioUrl,
      (src) => {
        if (src) audio.src = src
        else audio.removeAttribute('src')
      },
      { flush: 'sync' }
    )
    const unwords = watch(player.spoken, (range) =>
      page.readAlong({ turnId: id, clock: player.recordingClock(), range: range && { ...range } })
    )
    signal.addEventListener(
      'abort',
      () => {
        unwatch()
        unwords()
        player.release()
        phase = 'idle'
        sync()
        audio.removeAttribute('src')
        audio.load()
      },
      { once: true }
    )
    const events = {
      canplay: player.readyAudio,
      playing: player.playing,
      waiting: () => player.pauseAudio(),
      pause: () => player.pauseAudio(),
      ended: () => {
        page.saveReplay(id)
        player.pauseAudio(true)
      },
      error: player.playbackError
    }
    for (const [name, fn] of Object.entries(events)) audio.addEventListener(name, fn, { signal })
    player.begin(true)
    function show(row) {
      turn = {
        ...turn,
        question: row.question,
        reply: row.answer || row.userMessage || '',
        sources: row.trace?.evidence,
        keyPoints: row.trace?.keyPoints,
        motionPlan: row.trace?.motionPlan ?? turn.motionPlan
      }
      sync()
    }
    try {
      const result = await readSpeechStream(
        response,
        id,
        {
          onTurn: show,
          onText(reply, question) {
            turn = { ...turn, reply, question: question ?? turn.question }
            sync()
          },
          onMotionPlan(motionPlan) {
            turn = { ...turn, motionPlan }
            sync()
          },
          onLipSync(segment, packet) {
            drive({ kind: 'track', segment, packet })
          },
          onAudio: player.append,
          onAudioReset: player.discardClips
        },
        signal
      )
      if (signal.aborted) return
      show(result)
      player.finish('', result.status === 'completed' && result.audioReady && !result.speechError)
      if (!player.audioUrl.value) {
        phase = 'idle'
        sync()
      }
      return result
    } catch (error) {
      if (signal.aborted) return
      stop()
      throw error
    }
  }
  return { play, stop }
}
