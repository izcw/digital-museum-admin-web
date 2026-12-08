import { indexSpeechWords, measureVoicing, spokenAt } from '@guide-sdk/speech-readalong'
import { nextTick, ref, shallowRef } from 'vue'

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

export function useRecordedPerformance(turn, mouth, spoken, notice, onStart) {
  const video = ref(),
    pose = shallowRef(),
    playing = ref(false)
  let key,
    log,
    audio,
    context,
    timer,
    version = 0,
    previousWord,
    previousPose
  const fresh = () => ({ lips: [], words: [], poses: [] })
  function stop() {
    version++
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
    if (playing.value) {
      mouth.value = spoken.value = undefined
    }
    playing.value = false
    pose.value = undefined
  }
  function select(id) {
    if (id === key) return
    stop()
    key = id
    log = fresh()
    previousWord = previousPose = undefined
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
    const el = document.querySelector('video[data-current="true"]')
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
    try {
      const ctx = new AudioContext()
      context = ctx
      const [saved, buffer] = await Promise.all([
        log.lips.length ? log : archive(key),
        fetch(url, { credentials: 'include' }).then(async (response) => {
          if (!response.ok) throw new Error('原声读取失败')
          return ctx.decodeAudioData(await response.arrayBuffer())
        }),
        ctx.resume()
      ])
      if (token !== version) return
      const data = saved || fresh()
      const pcm = buffer.getChannelData(0)
      const ordered = (rows) =>
        rows
          .filter((row) => Number.isFinite(row.t))
          .slice()
          .sort((a, b) => a.t - b.t)
      const lips = ordered(data.lips)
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
      if (!words.length || (selection && !interval)) {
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
      const draw = () => {
        if (token !== version) return
        const t = start + Math.max(0, ctx.currentTime - started)
        if (t >= end) {
          stop()
          return
        }
        const lip = lastAt(lips, t)
        // The archive is a change log: a pose remains valid until its next event.
        mouth.value = lip?.v
        const w = lastAt(words, t)
        const next = w && words[words.indexOf(w) + 1]
        spoken.value = w?.v && {
          ...w.v,
          progress: Math.min(1, (t - w.t) / Math.max(0.04, (next?.t ?? t + 0.1) - w.t))
        }
        const p = lastAt(poses, t) ?? poses[0]
        pose.value = p
        const el = video.value
        if (el && el.readyState >= 1 && p && el.currentSrc === p.url && el.duration > 0) {
          const pos = Math.max(0, p.pos + t - p.t) % el.duration
          if (Math.abs(el.currentTime - pos) > 0.065 && !el.seeking) el.currentTime = pos
          if (el.paused) void el.play().catch(() => {})
        }
        timer = requestAnimationFrame(draw)
      }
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
  return { video, pose, playing, select, capture, save, play, stop }
}
