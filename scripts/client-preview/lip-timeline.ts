import { parseTrack, type Track } from 'openlipsync-browser'
import type { LipPacket, LipSample } from '../../src/api/guide-lip-sync'

export type Timelines = Array<Track | undefined>

// Validate each block once. Keep both sides of every chunk so the SDK can
// interpolate over packet boundaries and apply its phonetic lookahead.
export function addBlock(tracks: Timelines, index: number, packet: LipPacket) {
  if (!Number.isInteger(index) || index < 0 || index >= 3) return
  if (packet.version === 1) {
    const track = parseTrack({ times: [0], frames: [null], neutral: packet.neutral })
    tracks[index] = { times: [], frames: [], neutral: track.neutral }
    return
  }
  const track = tracks[index]
  if (!track || packet.done) return
  const { stepMs, startMs, frames } = packet
  if (!frames?.length || stepMs !== 20 || startMs !== track.times.length * stepMs)
    throw new Error('口型轨迹时间不连续')
  const block = parseTrack({
    neutral: track.neutral,
    times: frames.map((_, i) => startMs + i * stepMs),
    frames
  })
  track.times.push(...block.times)
  track.frames.push(...block.frames)
}

export function sample(tracks: Timelines, value?: LipSample, elapsed = 0) {
  if (!value) return
  const { segment, pose, timeMs } = value
  if (pose) return { pose }
  const track = tracks[segment]
  if (track?.frames.length) return { track, timeMs: Math.max(0, timeMs + elapsed * 1000) }
}

// Playback follows the decoded audio, not the frame cadence (or stalls) of
// the original browser. Only the start of each contiguous 20 ms clip matters.
export function replayAnchors(
  tracks: Timelines,
  samples: Array<{ t: number; v?: LipSample }>,
  duration: number
) {
  const anchors: Array<{ t: number; v: LipSample }> = []
  let end = 0
  // Allow for MP3 encoder padding and the final partial 20 ms packet.
  const tolerance = 0.1
  for (let segment = 0; segment < tracks.length; segment++) {
    const track = tracks[segment]
    if (!track?.frames.length || track.frames.length !== track.times.length) return []
    const first = samples.find((row) => row.v?.segment === segment && Number.isFinite(row.v.timeMs))
    const start = segment && first?.v ? first.t - first.v.timeMs / 1000 : end
    if (Math.abs(start - end) > tolerance || start >= duration) return []
    anchors.push({ t: start, v: { segment, timeMs: 0 } })
    end = start + (track.times[track.times.length - 1] + 20) / 1000
  }
  // Partial archives need the same audio-only recovery as legacy recordings.
  return end + tolerance < duration ? [] : anchors
}
