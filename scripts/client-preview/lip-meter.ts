// Count only completed player.draw calls. A new video texture, repaint or an
// interpolated display frame need not consume a new 20 ms acoustic sample.
export type MeterFrame = {
  session: string
  startedAt: number
  sampleMs: number
  segment: number
}

export class LipMeter {
  private session = ''
  private start = 0
  private firstMs: number | null = null
  private frames = 0
  private samples = 0
  private lastSample = -1
  private lastSegment = -1
  private rates: { renderFps: number; sampleFps: number } | undefined
  private emit: (value: { firstMs: number | null; renderFps?: number; sampleFps?: number }) => void

  constructor(emit: LipMeter['emit']) {
    this.emit = emit
  }

  draw(frame: MeterFrame, now: number, open: boolean) {
    const initial = frame.session !== this.session
    const resumed = !this.start
    if (resumed) this.start = now
    if (initial) {
      this.session = frame.session
      this.firstMs = null
      this.rates = undefined
      this.start = now
      this.frames = this.samples = 0
    }
    const index = Math.floor(frame.sampleMs / 20)
    if (!initial && !resumed) {
      this.frames++
      if (frame.segment !== this.lastSegment || index !== this.lastSample) this.samples++
    }
    this.lastSegment = frame.segment
    this.lastSample = index
    const first = this.firstMs === null && open
    if (first) this.firstMs = Math.round(Math.max(0, now - frame.startedAt))
    if (now - this.start >= 1000 || (!this.rates && now - this.start >= 500)) {
      this.update(now)
    } else if (initial || first) this.emit({ ...this.rates, firstMs: this.firstMs })
  }

  private update(now: number) {
    const scale = 1000 / (now - this.start)
    this.rates = { renderFps: this.frames * scale, sampleFps: this.samples * scale }
    this.emit({ ...this.rates, firstMs: this.firstMs })
    this.start = now
    this.frames = this.samples = 0
  }

  // Retain the final reading on pause. Exclude the pause from the next window.
  pause(now: number) {
    if (!this.start) return
    if (now - this.start >= 160 && this.frames > 1) this.update(now)
    this.start = 0
    this.frames = this.samples = 0
  }
}
