import { indexSpeechWords, measureVoicing, spokenAt } from '@guide-sdk/speech-readalong'
import { computed, nextTick, ref, shallowRef } from 'vue'
import { version as engineVersion } from 'openlipsync-browser'
import { addBlock, replayAnchors, sample } from './lip-timeline'
import { estimatePose, monoPcm, requestSpeechTrack } from '../../src/api/guide-lip-sync'

const database = () =>
  new Promise((resolve, reject) => {
    const req = indexedDB.open('museum-debug-performance', 1)
    req.onupgradeneeded = () => req.result.createObjectStore('turns')
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
async function archive(id, data) {
  const db = await database()
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('turns', data ? 'readwrite' : 'readonly')
      const records = tx.objectStore('turns')
      const req = data ? records.put(data, id) : records.get(id)
      tx.oncomplete = () => resolve(req.result)
      tx.onerror = tx.onabort = () => reject(tx.error)
    })
  } finally {
    db.close()
  }
}

export function useRecordedPerformance(
  turn,
  mouth,
  spoken,
  notice,
  onStart,
  recovery,
  resolveClip
) {
  let video
  const pose = shallowRef()
  const upcoming = shallowRef()
  const playing = ref(false)
  const replaySource = computed(() => pose.value && resolveClip(pose.value.url))
  const replayNextSource = computed(() => upcoming.value && resolveClip(upcoming.value.url))

  function setVideo(current) {
    if (video && video.playbackRate !== 1) video.playbackRate = 1
    video = current
  }
  let key,
    log,
    audio,
    context,
    timer,
    version = 0,
    previousWord,
    previousPose
  let run = -1
  let recovering
  const fresh = () => ({ version: 1, engineVersion, tracks: [], lips: [], words: [], poses: [] })
  function stop() {
    version++
    recovering?.abort()
    recovering = undefined
    cancelAnimationFrame(timer)
    if (audio) {
      audio.onended = null
      if (playing.value) {
        try {
          audio.stop()
        } catch {
          /* cancelled before start */
        }
      }
      audio.disconnect()
      audio = undefined
    }
    if (context) {
      void context.close()
      context = undefined
    }
    mouth.value = spoken.value = undefined
    if (video && video.playbackRate !== 1) video.playbackRate = 1
    playing.value = false
    pose.value = undefined
    upcoming.value = undefined
  }
  function select(id) {
    if (id === key) return
    stop()
    key = id
    log = fresh()
    previousWord = previousPose = undefined
  }
  function drive(data) {
    if (!Number.isSafeInteger(data.run) || data.run < run) return
    if (data.kind === 'reset') {
      run = data.run
      if (context) stop()
      mouth.value = undefined
      log = fresh()
      previousWord = previousPose = undefined
      return
    }
    if (data.run !== run || !key || data.turnId !== key || playing.value) return
    if (data.kind === 'track') {
      try {
        addBlock(log.tracks, data.segment, data.packet)
      } catch {
        notice.value = '收到的口型数据不完整，保留原动作。'
      }
    } else if (data.kind === 'sample') {
      capture('lips', data)
      const input = sample(log.tracks, data.value)
      mouth.value = input && {
        input,
        turnId: key,
        run,
        session: 'live-' + run,
        startedAt: data.startedAt,
        sampleMs: data.value.timeMs,
        rms: data.value.rms,
        segment: data.value.segment
      }
    }
  }
  function capture(kind, data) {
    if (playing.value || !key || data.turnId !== key || !Number.isFinite(data.clock)) return
    const t = data.clock
    if (kind === 'words') {
      const w = data.range
      if (w?.start === previousWord?.start && w?.end === previousWord?.end) return
      previousWord = w
      log.words.push({ t, v: w })
    } else {
      log.lips.push({ t, v: data.value })
    }
    const el = video
    if (!el?.currentSrc) return
    if (
      !previousPose ||
      previousPose.url !== el.currentSrc ||
      Math.abs(el.currentTime - (previousPose.pos + t - previousPose.t)) > 0.075
    ) {
      previousPose = { t, url: el.currentSrc, pos: el.currentTime }
      log.poses.push(previousPose)
    }
  }
  async function save(id) {
    if (id && id === key && log.lips.length) {
      try {
        await archive(id, log)
      } catch {
        notice.value = '当前浏览器未能保存回播画面，本页仍可回播。'
      }
    }
  }
  async function play(url, selection) {
    if (!key || !url) {
      notice.value = '请等本轮回答播报完成后再回播。'
      return
    }
    stop()
    const token = version
    const startedAt = performance.timeOrigin + performance.now()
    try {
      const ctx = new AudioContext()
      context = ctx
      const controller = new AbortController()
      recovering = controller
      const [saved, buffer] = await Promise.all([
        // Private browsing or a storage quota can make IndexedDB unavailable.
        // The authenticated recording can still reconstruct the timeline.
        log.lips.length ? log : archive(key).catch(() => undefined),
        fetch(url, { credentials: 'include', signal: controller.signal }).then(async (response) => {
          if (!response.ok) throw new Error('原声读取失败')
          return ctx.decodeAudioData(await response.arrayBuffer())
        }),
        ctx.resume()
      ])
      if (token !== version) return
      const data = saved || fresh()
      const pcm = buffer.getChannelData(0)
      const ordered = (rows = []) =>
        rows
          .filter((row) => Number.isFinite(row.t))
          .slice()
          .sort((a, b) => a.t - b.t)
      // Keep the audio, words and actions. Re-analyse legacy motion once after
      // an engine upgrade instead of replaying stale phonetic timing.
      let tracks =
        data.version === 1 && data.engineVersion === engineVersion && Array.isArray(data.tracks)
          ? data.tracks
          : []
      const lips = replayAnchors(tracks, ordered(data.lips), buffer.duration)
      const poses = ordered(data.poses)
      let words = ordered(data.words)
      const indexed = indexSpeechWords(turn.value?.reply || '', 0)
      const selected = indexed.filter(
        (w) => selection && w.end > selection.start && w.start < selection.end
      )
      const startWord = selected[0],
        endWord = selected.at(-1)
      const bounds = () => {
        const first = words.findIndex((row) => row.v?.start === startWord?.start && row.v)
        const last = words.findLastIndex((row) => row.v?.end === endWord?.end && row.v)
        if (first < 0 || last < first) return
        const next = words[last + 1]
        if (!next && endWord?.end !== indexed.at(-1)?.end) return
        const end = next?.t ?? buffer.duration
        if (end > words[first].t) return [words[first].t, Math.min(end, buffer.duration)]
      }
      let interval = selection ? bounds() : [0, buffer.duration]
      const complete = words.some(row => row.v && row.v.end === indexed.at(-1)?.end)
      if (!complete || (selection && !interval)) {
        const spans = measureVoicing(pcm, buffer.sampleRate)
        words = []
        let previous
        for (let t = 0; t < buffer.duration; t += 0.01) {
          const v = spokenAt(indexed, t, buffer.duration, spans)
          if (v?.start !== previous?.start) words.push({ t, v })
          previous = v
        }
        if (selection) interval = bounds()
      }
      if (!interval || interval[1] <= interval[0]) {
        stop()
        notice.value = '所选文字没有对应的播报时间。'
        return
      }
      const [start, end] = interval
      notice.value = ''
      // Old PNG logs and another browser's audio-only archives have no v1 track.
      // Recreate it from the archived waveform without a second TTS request.
      let estimated
      if (!lips.length) {
        const samples = await monoPcm(buffer)
        if (token !== version) return
        const { url: endpoint, language } = recovery()
        try {
          tracks = []
          if (!endpoint) throw Error('未提供回播口型接口')
          await requestSpeechTrack(
            endpoint,
            samples,
            turn.value?.reply || '',
            language,
            controller.signal,
            (packet) => addBlock(tracks, 0, packet)
          )
          if (!tracks[0]?.frames.length) throw new Error()
        } catch {
          if (token !== version) return
          estimated = samples
          notice.value = '本次回播按原声音频估算开口。'
        }
        if (token !== version) return
        lips.splice(0, lips.length, { t: 0, v: { segment: 0, timeMs: 0 } })
        if (!estimated) {
          // Cache the rebuilt timeline only on successful completion, never a
          // partially downloaded track or the approximate audio fallback.
          log = { version: 1, engineVersion, tracks, lips, poses, words }
          void archive(key, log).catch(() => {})
        }
      }
      onStart()
      const source = ctx.createBufferSource()
      source.buffer = buffer
      source.connect(ctx.destination)
      audio = source
      let started
      const lastAt = (rows, t) => {
        let lo = 0,
          hi = rows.length
        while (lo < hi) {
          const mid = (lo + hi) >>> 1
          if (rows[mid].t <= t) lo = mid + 1
          else hi = mid
        }
        return rows[lo - 1]
      }
      let lastSeek = -Infinity
      let syncedVideo
      let syncedPose
      let nextChange = 1
      function selectPose(t) {
        const p = lastAt(poses, t) ?? poses[0]
        pose.value = p
        // 同一动作也会记录时钟校准点。只预读下一次真正换片，保留中间的完整循环。
        while (
          nextChange < poses.length &&
          (poses[nextChange].t <= t || poses[nextChange].url === p?.url)
        )
          nextChange++
        const next = poses[nextChange]
        const remaining =
          video && video.src === replaySource.value && Number.isFinite(video.duration)
            ? (video.duration - video.currentTime) / (video.playbackRate || 1)
            : Infinity
        if (!p || remaining + 0.12 < Math.min(next?.t ?? end, end) - t) upcoming.value = undefined
        else upcoming.value = next && next.t < end ? next : null
        return p
      }
      const draw = () => {
        if (token !== version) return
        const output = ctx.getOutputTimestamp?.()
        const now =
          output?.performanceTime > 0 && ctx.state === 'running'
            ? Math.min(
                ctx.currentTime,
                output.contextTime + Math.max(0, performance.now() - output.performanceTime) / 1000
              )
            : ctx.currentTime
        const t = start + Math.max(0, now - started)
        if (t >= end) {
          stop()
          return
        }
        const lip = lastAt(lips, t)
        const input = estimated
          ? { pose: estimatePose(t * 1000, estimated) }
          : sample(tracks, lip?.v, lip ? t - lip.t : 0)
        mouth.value = input && {
          input,
          session: 'replay-' + token,
          startedAt,
          sampleMs: input.timeMs ?? t * 1000,
          segment: lip?.v.segment ?? 0
        }
        const w = lastAt(words, t)
        const next = w && words[words.indexOf(w) + 1]
        spoken.value = w?.v && {
          ...w.v,
          progress: Math.min(1, (t - w.t) / Math.max(0.04, (next?.t ?? t + 0.1) - w.t))
        }
        const p = selectPose(t)
        // The same double-buffered action player owns both live and archived
        // playback. Only synchronise the clip it actually promoted.
        const el = video
        if (p && el && el.src === replaySource.value && !el.error && el.duration > 0) {
          const pos = Math.max(0, p.pos + t - p.t) % el.duration
          const delta = pos - el.currentTime
          const drift = delta - Math.round(delta / el.duration) * el.duration
          const initial = syncedVideo !== el
          // 只在进入片段、跳转选区或遇到新的录制时间点时校正位置。
          // 解码短暂落后时，连续追帧会反复从关键帧开始解码。
          if (!el.seeking && el.readyState >= 3) {
            if (initial) lastSeek = -Infinity
            const distance = Math.abs(drift)
            // 录制的换片点靠近自然片尾时，提前微调速度，避免先停在末帧等音频。
            const untilChange = (upcoming.value?.t ?? Infinity) - t
            const lead = el.duration - el.currentTime - untilChange
            const adjustment =
              Math.abs(lead) < 0.12
                ? lead / Math.max(0.5, untilChange)
                : distance < 0.035
                  ? 0
                  : drift
            const rate = 1 + Math.max(-0.08, Math.min(0.08, adjustment))
            if (Math.abs(el.playbackRate - rate) >= 0.01) el.playbackRate = rate
            const enteringMidClip = initial && (p.pos > 0.08 || start - p.t > 0.08)
            if (
              p !== syncedPose &&
              untilChange >= 0.35 &&
              distance > (enteringMidClip ? 0.08 : 0.35) &&
              t - lastSeek >= 1
            ) {
              for (let i = 0; i < el.seekable.length; i++) {
                if (pos < el.seekable.start(i) || pos > el.seekable.end(i)) continue
                el.currentTime = pos
                lastSeek = t
                break
              }
            }
            syncedVideo = el
            syncedPose = p
          }
        }
        timer = requestAnimationFrame(draw)
      }
      selectPose(start)
      playing.value = true
      source.onended = () => {
        if (token === version) stop()
      }
      await nextTick()
      if (token !== version) return
      started = ctx.currentTime
      source.start(started, start, end - start)
      draw()
    } catch {
      if (token === version) {
        stop()
        notice.value = '未能读取本轮回播记录。'
      }
    }
  }
  return {
    setVideo,
    replaySource,
    replayNextSource,
    playing,
    select,
    drive,
    capture,
    save,
    play,
    stop
  }
}
