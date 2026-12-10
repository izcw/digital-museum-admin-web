<script setup>
  import { onMounted, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
  const props = defineProps({ frame: Object })
  const placement = shallowRef()
  const canvas = ref()
  let tracks, timer, decoded, showing, notedRun, trackedVideo, videoCallback, mediaTime
  function trackVideo(video) {
    if (trackedVideo === video) return
    if (videoCallback !== undefined) trackedVideo?.cancelVideoFrameCallback?.(videoCallback)
    trackedVideo = video
    mediaTime = videoCallback = undefined
    function presented(now, info) {
      mediaTime = info.mediaTime
      if (decoded && props.frame) schedule()
      videoCallback = video.requestVideoFrameCallback(presented)
    }
    if (video?.requestVideoFrameCallback) videoCallback = video.requestVideoFrameCallback(presented)
  }
  const cancel = new AbortController()
  // Work in the same corner-normalized coordinates as the DH driver.
  const patch = document.createElement('canvas')
  patch.width = 112
  patch.height = 84
  const pixels = patch.getContext('2d', { willReadFrequently: true })
  function cropOffset(target) {
    if (!target.currentSrc?.includes('/actions/preview/')) return [0, 0]
    return target.currentSrc.endsWith('/a-yang-idle-01.webm') ? [284, 148] : [160, 100]
  }

  function drawSource(target) {
    const [x, y] = cropOffset(target)
    if (target.currentSrc?.includes('/actions/preview/compact/'))
      pixels.drawImage(target, x, y, 496, 1680)
    else pixels.drawImage(target, x, y)
  }

  function drawLocalOpening(ctx, target, transform, center, aperture) {
    // During inference gaps, move only the lips of the currently displayed pose.
    // Follow its native seam and keep both corners stationary.
    pixels.setTransform(transform.inverse())
    pixels.clearRect(
      0,
      0,
      target.videoWidth || target.naturalWidth,
      target.videoHeight || target.naturalHeight
    )
    drawSource(target)
    const src = pixels.getImageData(0, 0, 112, 84)
    const out = pixels.createImageData(112, 84)
    for (let x = 17; x < 96; x++) {
      const left = x <= center.x
      const weight = left ? (x - 16) / (center.x - 16) : (96 - x) / (96 - center.x)
      const seam = 38 + (center.y - 38) * weight
      const gap = 11 * Math.max(0, Math.min(1, aperture)) * Math.sin((Math.PI * (x - 16)) / 80)
      const top = seam - gap * 0.32,
        bottom = seam + gap * 0.68
      for (let y = Math.max(0, Math.floor(top - 14)); y < Math.min(84, bottom + 14); y++) {
        const fade = Math.max(0, 1 - Math.max(top - y, y - bottom, 0) / 14)
        const row = y < top ? y + gap * 0.32 * fade : y > bottom ? y - gap * 0.68 * fade : seam
        const lo = Math.max(0, Math.min(82, Math.floor(row))),
          mix = row - lo
        const dst = 4 * (112 * y + x),
          from = 4 * (112 * lo + x)
        const shade = 1 - 0.46 * Math.min(1, Math.max(0, Math.min(y - top, bottom - y)))
        for (let c = 0; c < 3; c++)
          out.data[dst + c] =
            shade * ((1 - mix) * src.data[from + c] + mix * src.data[from + 448 + c])
        out.data[dst + 3] = Math.round(255 * fade * Math.min(1, weight * 5))
      }
    }
    pixels.putImageData(out, 0, 0)
    ctx.drawImage(patch, 0, 0)
  }

  function drawDriven(ctx, image, source, dest) {
    // Map left corner, lip centre and right corner independently. Translating
    // the entire patch to match the centre displaced both corners on head turns.
    for (const [start, end, anchor] of [
      [0, source.x, 16],
      [source.x, image.width, 96]
    ]) {
      const scale = (dest.x - anchor) / (source.x - anchor)
      const shear = (dest.y - source.y) / (source.x - anchor)
      ctx.save()
      ctx.transform(scale, shear, 0, 1, anchor * (1 - scale), -anchor * shear)
      ctx.drawImage(image, start, 0, end - start, image.height, start, 0, end - start, image.height)
      ctx.restore()
    }
  }

  // Match the colour of the current source pose before blending the lip perimeter.
  const donor = document.createElement('canvas')
  donor.width = 112
  donor.height = 84
  const donorPixels = donor.getContext('2d', { willReadFrequently: true })
  function blendDriven(ctx, target, transform, image, source, dest) {
    pixels.setTransform(transform.inverse())
    drawSource(target)
    const base = pixels.getImageData(0, 0, 112, 84).data
    donorPixels.clearRect(0, 0, 112, 84)
    drawDriven(donorPixels, image, source, dest)
    const patchData = donorPixels.getImageData(0, 0, 112, 84)
    const data = patchData.data
    const shift = [0, 0, 0]
    let weight = 0
    for (let y = 0; y < 84; y++) {
      for (let x = 0; x < 112; x++) {
        const radius = Math.hypot((x - dest.x) / 48, (y - dest.y) / 25)
        const i = 4 * (112 * y + x)
        if (radius > 0.78 && radius < 1 && data[i + 3] > 48 && base[i + 3] > 192) {
          const w = data[i + 3] / 255
          for (let c = 0; c < 3; c++) shift[c] += (base[i + c] - data[i + c]) * w
          weight += w
        }
        const edge = Math.max(0, Math.min(1, (1 - radius) / 0.27))
        data[i + 3] *= edge * edge * (3 - 2 * edge)
      }
    }
    if (weight > 8) {
      for (let c = 0; c < 3; c++) shift[c] = Math.max(-12, Math.min(12, shift[c] / weight))
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3]) for (let c = 0; c < 3; c++) data[i + c] += shift[c]
      }
    }
    donorPixels.putImageData(patchData, 0, 0)
    ctx.drawImage(donor, 0, 0)
  }

  const probe = document.createElement('canvas')
  const probeContext = probe.getContext('2d', { willReadFrequently: true })
  function matchFrame(source, track, expected) {
    if (!track.signatures || !probeContext) return expected
    const [w, h] = track.size
    if (probe.width !== w || probe.height !== h) {
      probe.width = w
      probe.height = h
    }
    probeContext.imageSmoothingEnabled = false
    probeContext.clearRect(0, 0, w, h)
    const [dx, dy] = cropOffset(source)
    const [x, y, rw, rh] = track.region
    const ratio = source.currentSrc?.includes('/actions/preview/compact/') ? 0.75 : 1
    probeContext.drawImage(
      source,
      (x - dx) * ratio,
      (y - dy) * ratio,
      rw * ratio,
      rh * ratio,
      0,
      0,
      w,
      h
    )
    const rgba = probeContext.getImageData(0, 0, w, h).data
    let best = expected,
      lowest = Infinity
    const size = w * h
    for (
      let index = Math.max(0, expected - 2);
      index <= Math.min(track.frames.length - 1, expected + 2);
      index++
    ) {
      let score = 0
      for (let j = 0; j < size; j++) {
        score += Math.abs(rgba[j * 4 + 1] - track.signatures[index * size + j])
      }
      if (
        score < lowest ||
        (score === lowest && Math.abs(index - expected) < Math.abs(best - expected))
      ) {
        best = index
        lowest = score
      }
    }
    return best
  }
  let lastTime, lastTarget, lastPatch, stageWidth, stageHeight
  const nextTrackCheck = new Map()
  async function loadUploadTrack(asset, key) {
    if ((nextTrackCheck.get(key) || 0) > performance.now()) return
    nextTrackCheck.set(key, Infinity)
    try {
      const response = await fetch(asset.pathname + '/mouth-track', { signal: cancel.signal })
      if (response.ok) {
        const result = await response.json()
        if (result.status === 'ready') {
          tracks[key] = result.track
          schedule()
          return
        }
      }
    } catch {
      /* Retry while this action is being used. */
    }
    nextTrackCheck.set(key, performance.now() + 3000)
  }
  function locate() {
    const stage = canvas.value?.parentElement
    const video =
      stage?.querySelector('video.replay-pose') ||
      stage?.querySelector('video[data-current="true"]')
    trackVideo(video)
    const target = video || stage?.querySelector('img.selected-portrait')
    const src = target?.currentSrc || target?.src
    if (!src || !tracks) return
    const asset = new URL(src, location.href)
    if (
      asset.origin !== location.origin ||
      !(
        asset.pathname.includes('/digital-human/') ||
        /\/guide-runtime\/assets\/[a-f0-9]{64}$/.test(asset.pathname)
      )
    )
      return
    const filename = asset.pathname.split('/').pop()
    const track = tracks[filename]
    if (!track) {
      if (/^[a-f0-9]{64}$/.test(filename)) void loadUploadTrack(asset, filename)
      return
    }
    const i = video
      ? Math.min(
          track.frames.length - 1,
          Math.floor((mediaTime ?? video.currentTime) * track.fps + 0.001)
        )
      : 0
    if (video && video.readyState < 2) return
    const width = stage.clientWidth,
      height = stage.clientHeight
    if (!width || !height) return false
    if (
      lastTarget === target &&
      lastTime === i &&
      lastPatch === decoded &&
      stageWidth === width &&
      stageHeight === height
    )
      return true
    stageWidth = width
    stageHeight = height
    lastTarget = target
    lastTime = i
    lastPatch = decoded
    const surface = canvas.value

    const ctx = surface.getContext('2d')
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, surface.width, surface.height)
    const frameIndex =
      video && !(decoded.frame.gpuPatch && mediaTime !== undefined)
        ? matchFrame(target, track, i)
        : i
    const corners = track.frames[frameIndex]
    if (!corners) {
      lastPatch = undefined
      return false
    }
    const [x, y, x2, y2, cx, cy] = corners
    const a = (x2 - x) / 80,
      b = (y2 - y) / 80
    const transform = new DOMMatrix([a, b, -b, a, x - 16 * a + 38 * b, y - 16 * b - 38 * a])
    if (a * a + b * b < 0.0001) return false
    const dest =
      Number.isFinite(cx) && Number.isFinite(cy)
        ? new DOMPoint(cx, cy).matrixTransform(transform.inverse())
        : new DOMPoint(56, 38)
    if (dest.x <= 17 || dest.x >= 95) return false
    // Match the video's contain / center-bottom placement in local CSS pixels.
    // Only the mouth-sized layer needs repainting as the face moves.
    const scale = Math.min(width / track.width, height / track.height)
    const left = (width - track.width * scale) / 2 + transform.e * scale
    const top = height - track.height * scale + transform.f * scale
    surface.style.transform = `matrix(${a * scale},${b * scale},${-b * scale},${a * scale},${left},${top})`
    if (decoded.frame.refPose) {
      drawLocalOpening(ctx, target, transform, dest, decoded.frame.aperture ?? 0.85)
    } else {
      const [mx, my] = decoded.frame.center || [56, 38]
      if (mx <= 17 || mx >= 95 || !Number.isFinite(mx + my)) return false
      if (decoded.frame.gpuPatch) drawDriven(ctx, decoded.image, new DOMPoint(mx, my), dest)
      else blendDriven(ctx, target, transform, decoded.image, new DOMPoint(mx, my), dest)
    }
    return true
  }
  let sequence = 0,
    accepted = 0
  function schedule() {
    if (timer === undefined) timer = requestAnimationFrame(align)
  }
  function align() {
    timer = undefined
    placement.value = Boolean(decoded && props.frame && locate())
    if (placement.value && decoded !== showing) {
      showing = decoded
      if (decoded.frame.open && notedRun !== decoded.frame.run && !document.hidden) {
        notedRun = decoded.frame.run
        parent.postMessage(
          {
            type: 'museum-mouth-painted',
            run: notedRun,
            at: performance.timeOrigin + performance.now()
          },
          location.origin
        )
      }
    }
    if ((props.frame?.png || props.frame?.refPose) && !trackedVideo?.requestVideoFrameCallback)
      schedule()
  }
  watch(
    () => props.frame,
    async (frame) => {
      const serial = ++sequence
      if (!frame?.png && !frame?.refPose) {
        accepted = serial
        decoded = showing = undefined
        schedule()
        return
      }
      let image
      try {
        if (!frame.refPose) {
          image = new Image()
          image.src = 'data:image/png;base64,' + frame.png
          await image.decode()
        }
      } catch {
        return
      }
      if (serial < accepted || frame.run !== props.frame?.run || cancel.signal.aborted) return
      accepted = serial
      decoded = { image, frame }
      if (timer !== undefined) cancelAnimationFrame(timer)
      align()
    },
    { flush: 'post' }
  )
  onMounted(async () => {
    try {
      const response = await fetch('../digital-human/ayang-dh/mouth-tracks.json', {
        signal: cancel.signal
      })
      if (response.ok) {
        tracks = await response.json()
        for (const track of Object.values(tracks)) {
          if (track.pixels)
            track.signatures = Uint8Array.from(atob(track.pixels), (c) => c.charCodeAt(0))
        }
      }
    } catch {
      /* Leave the original motion visible if registration is unavailable. */
    }
  })
  onBeforeUnmount(() => {
    trackVideo(undefined)
    cancel.abort()
    cancelAnimationFrame(timer)
  })
</script>
<template>
  <canvas
    ref="canvas"
    width="112"
    height="84"
    v-show="placement"
    class="mouth-overlay"
    aria-label="口型合成画面"
    aria-hidden="true"
  />
</template>
<style scoped>
  .mouth-overlay {
    position: absolute;
    top: 0;
    left: 0;
    width: 112px;
    height: 84px;
    pointer-events: none;
    transform-origin: 0 0;
  }
</style>
