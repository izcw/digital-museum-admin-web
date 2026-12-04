export const maxRecordingBytes = 8 * 1024 * 1024
const audioTypes: Record<string, string> = {
  webm: 'audio/webm',
  wav: 'audio/wav',
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  mp4: 'audio/mp4',
  ogg: 'audio/ogg',
  oga: 'audio/ogg',
  flac: 'audio/flac',
  aac: 'audio/aac'
}
export function validatedRecording(file: File) {
  if (!file.size || file.size > maxRecordingBytes)
    throw new Error('请选择非空且不超过 8 MB 的录音。')
  let type = file.type.split(';')[0].toLowerCase()
  if (type === 'audio/x-wav') type = 'audio/wav'
  if (type === 'audio/x-m4a') type = 'audio/mp4'
  if (type === 'audio/mp3') type = 'audio/mpeg'
  if (type === 'audio/x-flac') type = 'audio/flac'
  if (!type || type === 'application/octet-stream')
    type = audioTypes[file.name.split('.').pop()?.toLowerCase() || ''] || ''
  if (!Object.values(audioTypes).includes(type))
    throw new Error('支持 MP3、WAV、M4A、OGG、FLAC、AAC 和 WebM 录音。')
  return type === file.type
    ? file
    : new File([file], file.name, { type, lastModified: file.lastModified })
}
const sampleRate = 16000

export function wavFile(parts: Int16Array[], name: string) {
  const length = parts.reduce((n, part) => n + part.byteLength, 0)
  const header = new DataView(new ArrayBuffer(44))
  function label(index: number, value: string) {
    for (let i = 0; i < value.length; i++) header.setUint8(index + i, value.charCodeAt(i))
  }
  label(0, 'RIFF')
  header.setUint32(4, length + 36, true)
  label(8, 'WAVE')
  label(12, 'fmt ')
  header.setUint32(16, 16, true)
  header.setUint16(20, 1, true)
  header.setUint16(22, 1, true)
  header.setUint32(24, sampleRate, true)
  header.setUint32(28, sampleRate * 2, true)
  header.setUint16(32, 2, true)
  header.setUint16(34, 16, true)
  label(36, 'data')
  header.setUint32(40, length, true)
  return new File([header.buffer, ...parts.map((p) => new Int16Array(p).buffer)], name, {
    type: 'audio/wav'
  })
}

// Only the provider copy is converted. The original upload remains available in the archive.
export async function recognitionCopy(file: File) {
  try {
    const decoder = new OfflineAudioContext(1, 1, sampleRate)
    const decoded = await decoder.decodeAudioData(await file.arrayBuffer())
    if (!decoded.length || decoded.length * 2 + 44 > maxRecordingBytes) return
    let mono = decoded
    if (decoded.numberOfChannels !== 1) {
      const context = new OfflineAudioContext(1, decoded.length, sampleRate)
      const node = context.createBufferSource()
      node.buffer = decoded
      node.connect(context.destination)
      node.start()
      mono = await context.startRendering()
    }
    const pcm = Int16Array.from(mono.getChannelData(0), (v) =>
      Math.round(Math.max(-1, Math.min(1, v)) * (v < 0 ? 32768 : 32767))
    )
    return wavFile([pcm], 'recognition.wav')
  } catch {
    // Some uploads can only be decoded by the configured batch recognizer.
    return undefined
  }
}

interface CaptureCallbacks {
  deviceId?: string
  onInput?: (label: string) => void
  onFinish: (file: File, duration: number, releasedAt: number) => void
  onError: (message: string) => void
  onSamples: (samples: Int16Array) => void
  onLevel: (level: number) => void
}

export function captureDebugVoice({
  deviceId,
  onInput,
  onFinish,
  onError,
  onSamples,
  onLevel
}: CaptureCallbacks) {
  let stream: MediaStream | undefined
  let context: AudioContext | undefined
  let node: AudioWorkletNode | undefined
  let timer: number | undefined
  let flushTimer: number | undefined
  let inputLabel = ''
  let startedAt = 0
  let releasedAt = 0
  let ended = false,
    finishing = false
  let sampleCount = 0,
    loudSamples = 0,
    previousLevel = 0,
    lastReading = 0
  const parts: Int16Array[] = []
  function release() {
    if (ended) return
    ended = true
    window.clearTimeout(timer)
    window.clearTimeout(flushTimer)
    stream?.getTracks().forEach((track) => {
      track.onended = null
      track.stop()
    })
    node?.port.close()
    node?.disconnect()
    if (context && context.state !== 'closed') void context.close().catch(() => {})
    onLevel(0)
  }
  function fail(message: string) {
    if (ended) return
    release()
    onError(message)
  }
  function finish() {
    if (ended) return
    const ms = Math.round((sampleCount * 1000) / sampleRate)
    if (!sampleCount && performance.now() - startedAt >= 300)
      return fail('麦克风已打开，但没有收到音频数据，请在调试设置中切换输入设备后重试。')
    if (ms < 250) return fail('录音太短，请重新录制。')
    if (loudSamples < sampleRate * 0.035)
      return fail(
        `没有检测到麦克风声音${inputLabel ? `（${inputLabel}）` : ''}。请确认已取消静音，或在调试设置中切换输入设备。`
      )
    release()
    onFinish(wavFile(parts, 'microphone.wav'), ms, releasedAt)
  }
  function stop() {
    if (ended || finishing) return
    if (!node) {
      release()
      return
    }
    finishing = true
    releasedAt = performance.now()
    node.port.postMessage({ type: 'finish' })
    flushTimer = window.setTimeout(() => fail('录音采集中断，请检查麦克风后重试。'), 1200)
  }
  const ready = (async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof AudioContext === 'undefined')
      throw new Error('当前页面无法访问麦克风，请使用 HTTPS 或 localhost 打开调试。')
    context = new AudioContext()
    if (!context.audioWorklet) throw new Error('当前浏览器不支持实时录音，请更新浏览器或上传录音。')
    const mic = navigator.mediaDevices
      .getUserMedia({
        audio: {
          ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true
        },
        video: false
      })
      .then((value) => {
        if (ended) value.getTracks().forEach((t) => t.stop())
        else stream = value
      })
    await Promise.all([
      mic,
      context.resume(),
      context.audioWorklet.addModule(new URL('./debug-pcm-worklet.js', import.meta.url))
    ])
    if (ended || !stream) return
    const source = context.createMediaStreamSource(stream)
    node = new AudioWorkletNode(context, 'pcm-recorder', {
      channelCount: 1,
      channelCountMode: 'explicit'
    })
    const mute = context.createGain()
    mute.gain.value = 0
    source.connect(node).connect(mute).connect(context.destination)
    node.port.onmessage = ({ data }) => {
      if (ended) return
      if (data?.type === 'finished') {
        finish()
        return
      }
      if (!(data instanceof Int16Array) || !data.length) return
      const remaining = 60 * sampleRate - sampleCount
      if (remaining <= 0) return
      const samples = data.subarray(0, remaining)
      parts.push(samples)
      sampleCount += samples.length
      let energy = 0
      for (const value of samples) energy += (value / 32768) ** 2
      const rms = Math.sqrt(energy / samples.length)
      if (rms > 0.0015) loudSamples += samples.length
      // Map roughly -60 .. -12 dBFS onto the visible travel of the five bars.
      const level = Math.min(1, Math.max(0, (20 * Math.log10(Math.max(0.0001, rms)) + 60) / 48))
      previousLevel = level > previousLevel ? level : previousLevel * 0.63 + level * 0.37
      if (performance.now() - lastReading >= 40) {
        onLevel(previousLevel)
        lastReading = performance.now()
      }
      onSamples(samples)
      if (sampleCount >= 60 * sampleRate) stop()
    }
    node.onprocessorerror = () => fail('录音处理器中断，请重新录制。')
    const track = stream.getAudioTracks()[0]
    if (!track || track.readyState === 'ended')
      throw new Error('麦克风已断开，请连接设备或切换输入设备。')
    track.onended = () => fail('麦克风已断开，请连接设备或切换输入设备。')
    inputLabel = track.label
    startedAt = performance.now()
    timer = window.setTimeout(stop, 60000)
    onInput?.(inputLabel)
  })().catch((error) => {
    if (ended) return
    const missingDevice = deviceId
      ? '所选麦克风不可用，请重新连接或在调试设置中选择其他输入设备。'
      : '没有找到麦克风，请连接输入设备或上传录音。'
    const messages: Record<string, string> = {
      NotAllowedError: '麦克风权限未开启，请在浏览器地址栏允许录音后重试。',
      NotFoundError: missingDevice,
      OverconstrainedError: missingDevice,
      NotReadableError: '无法读取麦克风，请检查系统输入设备及占用情况。'
    }
    fail(messages[error?.name] || (error instanceof Error ? error.message : '未能打开麦克风。'))
  })
  return { ready, stop, cancel: release }
}
