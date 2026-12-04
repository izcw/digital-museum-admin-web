export interface SpokenRange {
  start: number
  end: number
  progress: number
}

// Offsets refer to the original UTF-16 answer so that citations, emoji and
// punctuation do not shift the painted range. Latin words stay together.
const words =
  /\p{Script=Han}\p{M}*|(?:\p{Script=Latin}\p{M}*)+(?:['’-](?:\p{Script=Latin}\p{M}*)+)*|\p{Nd}+(?:[.,]\p{Nd}+)*|[\p{L}\p{N}]\p{M}*/gu

export function indexSpeechWords(text: string, offset: number) {
  const ranges = []
  let weight = 0
  let previous = 0
  for (const match of text.matchAll(words)) {
    const word = match[0]
    const gap = text.slice(previous, match.index)
    weight += /[。.!?！？;\n；]/u.test(gap) ? 0.85 : /[，,、：:]/u.test(gap) ? 0.4 : 0
    const from = weight
    if (/^\p{Nd}/u.test(word)) weight += word.length
    else if (/^\p{Script=Latin}/u.test(word))
      weight += Math.max(1, (word.toLowerCase().match(/[aeiouy]+/g) || []).length) * 1.25
    else weight++
    previous = match.index + word.length
    ranges.push({ start: offset + match.index, end: offset + previous, from, to: weight })
  }
  return ranges
}

type VoicedSpan = { start: number; end: number; preceding: number }
type Voicing = { spans: VoicedSpan[]; duration: number; voiced: number }

// As in voice-check, ignore leading/trailing silence and substantial pauses
// when estimating a word position for a clip without provider timestamps.
export function measureVoicing(pcm: Float32Array, sampleRate: number): Voicing {
  const step = Math.max(1, Math.round(sampleRate * 0.02))
  const levels = new Float32Array(Math.ceil(pcm.length / step))
  let peak = 0
  for (let i = 0; i < pcm.length; i += step) {
    let sum = 0
    const end = Math.min(pcm.length, i + step)
    for (let j = i; j < end; j++) sum += pcm[j] * pcm[j]
    const level = Math.sqrt(sum / (end - i))
    levels[Math.floor(i / step)] = level
    peak = Math.max(peak, level)
  }
  const duration = pcm.length / sampleRate
  const spans: VoicedSpan[] = []
  const threshold = Math.max(0.0001, peak * 0.045)
  let voiced = 0
  let start = -1
  let last = -1
  for (let frame = 0; frame <= levels.length; frame++) {
    if (frame < levels.length && levels[frame] > threshold) {
      if (start < 0) start = frame
      last = frame
    } else if (start >= 0 && (frame === levels.length || frame - last >= 7)) {
      const begin = (start * step) / sampleRate
      const end = Math.min(duration, ((last + 1) * step) / sampleRate)
      spans.push({ start: begin, end, preceding: voiced })
      voiced += end - begin
      start = -1
    }
  }
  return { spans, duration, voiced }
}

// Each media element has its own clock. A seek or a delayed clip is sampled at
// its actual media position and never advances words belonging to the next clip.
export function spokenAt(
  words: ReturnType<typeof indexSpeechWords>,
  time: number,
  duration: number,
  voice?: Voicing
): SpokenRange | undefined {
  if (
    !words.length ||
    !Number.isFinite(time) ||
    !Number.isFinite(duration) ||
    duration <= 0 ||
    time < 0 ||
    time >= duration
  )
    return
  let fraction = time / duration
  if (voice && Math.abs(voice.duration - duration) <= Math.max(0.15, duration * 0.03)) {
    const span = voice.spans.find((s) => s.start <= time && time < s.end)
    if (!span) return
    fraction = (span.preceding + time - span.start) / voice.voiced
  }
  const position = fraction * words[words.length - 1].to
  let low = 0,
    high = words.length
  while (low < high) {
    const mid = (low + high) >>> 1
    if (words[mid].to <= position) low = mid + 1
    else high = mid
  }
  const range = words[low]
  if (range && position >= range.from)
    return {
      start: range.start,
      end: range.end,
      progress: (position - range.from) / (range.to - range.from)
    }
}
