const sampleRate = 16000
function pcm16Sample(value) {
  return Math.round(Math.max(-1, Math.min(1, value)) * (value < 0 ? 32768 : 32767))
}

// 20 ms 同时整除字幕的首包、普通发送包和音量采样窗口，合批不会推迟任何完整网络包。
const samplesPerBlock = sampleRate / 50

/**
 * 只有录音图无法使用 16 kHz 时才重采样。保留跨音频块的滤波窗口和绝对样本位置，
 * 避免把 48 kHz 当成 16 kHz 播放、下采样产生高频混叠，或在每个 128 帧块末尾丢失字音。
 * @param {number} inputRate 工作线程的实际时钟，可以与麦克风设备标称的频率不同
 * @param {(sample:number)=>void} output 输出连续的 16 kHz 单声道样本
 */
function createResampler(inputRate, output) {
  const ratio = inputRate / sampleRate
  const radius = Math.ceil(12 * Math.max(1, ratio)),
    taps = 2 * radius,
    phases = 128
  const cutoff = 0.47 * Math.min(1, 1 / ratio),
    table = new Float32Array(taps * phases)
  // 预先归一化每个分数相位的 Blackman 窗低通核，采集时没有三角运算和逐帧分配。
  for (let phase = 0; phase < phases; phase++) {
    let sum = 0
    for (let tap = 0; tap < taps; tap++) {
      const x = tap - radius + 1 - phase / phases
      const window =
        0.42 + 0.5 * Math.cos((Math.PI * x) / radius) + 0.08 * Math.cos((2 * Math.PI * x) / radius)
      const weight =
        window * (x === 0 ? 2 * cutoff : Math.sin(2 * Math.PI * cutoff * x) / (Math.PI * x))
      table[phase * taps + tap] = weight
      sum += weight
    }
    for (let tap = 0; tap < taps; tap++) table[phase * taps + tap] /= sum
  }
  const capacity = 2 ** Math.ceil(Math.log2(taps + 2)),
    mask = capacity - 1,
    ring = new Float32Array(capacity)
  let inputs = 0,
    outputs = 0,
    first = 0,
    last = 0
  function emit() {
    const point = outputs * ratio,
      centre = Math.floor(point)
    const phase = Math.floor((point - centre) * phases)
    const offset = centre - radius + 1
    let value = 0
    for (let tap = 0; tap < taps; tap++) {
      const index = offset + tap
      const sample = index < 0 ? first : index >= inputs ? last : ring[index & mask]
      value += sample * table[phase * taps + tap]
    }
    outputs++
    output(value)
  }
  return {
    append(samples) {
      if (!inputs && samples.length) first = samples[0]
      for (const value of samples) {
        ring[inputs & mask] = last = value
        inputs++
        while (Math.floor(outputs * ratio) + radius < inputs) emit()
      }
    },
    finish() {
      // 最后半个滤波窗以末样本补全，输出总长度只由真实输入时长决定。
      const length = Math.round((inputs * sampleRate) / inputRate)
      while (outputs < length) emit()
    }
  }
}

class PcmRecorder extends AudioWorkletProcessor {
  constructor() {
    super()
    this.buffer = new Int16Array(samplesPerBlock)
    this.used = 0
    this.finished = false
    const graphRate = globalThis.sampleRate ?? sampleRate
    this.resampler =
      graphRate === sampleRate
        ? null
        : createResampler(graphRate, (value) => this.appendSample(value))
    this.port.onmessage = ({ data }) => {
      if (data?.type !== 'finish' || this.finished) return
      this.resampler?.finish()
      this.finished = true
      this.sendBlock()
      // MessagePort 保证顺序。主线程收到此消息时，最后一个不足 20 ms 的块已经收齐。
      this.port.postMessage({ type: 'finished' })
    }
  }
  appendSample(value) {
    this.buffer[this.used++] = pcm16Sample(value)
    if (this.used === samplesPerBlock) this.sendBlock()
  }
  sendBlock() {
    if (!this.used) return
    const pcm = this.used === samplesPerBlock ? this.buffer : this.buffer.subarray(0, this.used)
    this.port.postMessage(pcm, [pcm.buffer])
    this.used = 0
    if (!this.finished) this.buffer = new Int16Array(samplesPerBlock)
  }
  process(inputs) {
    if (this.finished) return false
    const samples = inputs[0]?.[0]
    if (!samples) return true
    if (this.resampler) this.resampler.append(samples)
    else for (let i = 0; i < samples.length; i++) this.appendSample(samples[i])
    return true
  }
}
registerProcessor('pcm-recorder', PcmRecorder)
