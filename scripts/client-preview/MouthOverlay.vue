<script setup>
  import { onMounted, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
  import { loadOralAtlas, mouthLight, paintInterior } from './oral-interior'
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
      if (decoded && props.frame) align()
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

  function drawLocalOpening(ctx, target, transform, center, aperture, anchors) {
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
    const light = mouthLight(src.data, center.x)
    for (let x = 17; x < 96; x++) {
      const left = x <= center.x
      const weight = left ? (x - 16) / (center.x - 16) : (96 - x) / (96 - center.x)
      const seam = restingSeam(x, center, anchors)
      const gap = 7 * Math.max(0, Math.min(1, aperture)) * Math.sin((Math.PI * (x - 16)) / 80)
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
        paintInterior(
          oralAtlas,
          out.data,
          dst,
          left ? weight / 2 : 1 - weight / 2,
          y - top,
          gap,
          light,
          unit(Math.min(y - top, bottom - y) / 2) * unit(gap / 3)
        )
        out.data[dst + 3] = Math.round(255 * fade * Math.min(1, weight * 5))
      }
    }
    pixels.putImageData(out, 0, 0)
    ctx.drawImage(patch, 0, 0)
  }

  const donor = document.createElement('canvas')
  donor.width = patch.width
  donor.height = patch.height
  const donorPixels = donor.getContext('2d', { willReadFrequently: true })
  let oralAtlas
  onMounted(async () => {
    try {
      oralAtlas = await loadOralAtlas()
      lastPatch = undefined
      schedule()
    } catch {
      // During inference gaps the native seam can still open without detail.
    }
  })
  const unit = (value) => Math.max(0, Math.min(1, value))

  // Both source and target express the resting seam relative to the corners.
  // Keep the tangent continuous where the two halves meet at the philtrum.
  function restingSeam(x, center, anchors) {
    const u = unit((x - 16) / 80)
    if (!anchors) {
      const mid = Math.sin(Math.PI * unit((center.x - 16) / 80))
      return 38 + ((center.y - 38) * Math.sin(Math.PI * u)) / Math.max(0.04, mid)
    }
    const segment = Math.min(7, Math.floor(u * 8))
    const t = u * 8 - segment
    return anchors[segment] * (1 - t) + anchors[segment + 1] * t
  }

  function lipColour(rgba, center, anchors) {
    const sum = [0, 0, 0]
    let total = 0
    for (let x = 32; x <= 80; x += 2) {
      const seam = Math.round(restingSeam(x, center, anchors))
      for (let dy = -10; dy <= 12; dy += 2) {
        const i = 4 * ((seam + dy) * 112 + x)
        const red = rgba[i],
          green = rgba[i + 1]
        const weight = (unit((red - green - 30) / 30) * unit((red - 96) / 48) * rgba[i + 3]) / 255
        total += weight
        for (let c = 0; c < 3; c++) sum[c] += rgba[i + c] * weight
      }
    }
    return total > 1 ? sum.map((value) => value / total) : null
  }

  function cavityBounds(driver, source, lip) {
    const top = new Float32Array(112),
      bottom = new Float32Array(112)
    for (let x = 16; x <= 96; x++) {
      const seam = restingSeam(x, source)
      let mass = 0,
        moment = 0
      for (let y = Math.floor(seam) - 9; y <= seam + 12; y++) {
        const i = (112 * y + x) * 4
        const red = driver[i],
          green = driver[i + 1]
        const dark = Math.min((lip[0] - red - 20) / 26, (lip[1] - green - 8) / 19)
        const tooth = Math.min(
          (0.75 * (lip[0] - lip[1]) - red + green) / 17,
          (green - lip[1] - 4) / 14
        )
        const evidence = (unit(Math.max(dark, tooth)) * driver[i + 3]) / 255
        mass += evidence
        moment += (y - seam) * evidence
      }
      const gap = Math.max(0, mass - 0.75)
      const center = mass ? (moment / mass) * unit(gap / 2) : 0
      top[x] = center - gap / 2
      bottom[x] = center + gap / 2
    }
    return [top, bottom]
  }

  function meanOffset(values, x) {
    let sum = 0
    for (let k = -5; k <= 5; k++)
      sum += (6 - Math.abs(k)) * values[Math.max(16, Math.min(96, Math.round(x) + k))]
    return sum / 36
  }

  function blendDriven(ctx, target, transform, image, source, dest, anchors) {
    pixels.resetTransform()
    pixels.clearRect(0, 0, patch.width, patch.height)
    pixels.setTransform(transform.inverse())
    drawSource(target)
    const base = pixels.getImageData(0, 0, 112, 84).data
    donorPixels.clearRect(0, 0, 112, 84)
    donorPixels.drawImage(image, 0, 0)
    const driver = donorPixels.getImageData(0, 0, 112, 84).data
    const output = donorPixels.createImageData(112, 84)
    const out = output.data
    const native = lipColour(base, dest, anchors)
    const generated = lipColour(driver, source)
    const [upper, lower] = cavityBounds(driver, source, generated || [170, 96, 93])
    const shift =
      native && generated
        ? native.map((v, c) => Math.max(-26, Math.min(26, v - generated[c])))
        : [0, 0, 0]
    let centralGap = 0
    for (let x = 36; x <= 76; x++) centralGap += lower[x] - upper[x]
    centralGap /= 41
    const ratio = ((source.x - 16) * (96 - dest.x)) / ((96 - source.x) * (dest.x - 16))
    for (let x = 17; x < 96; x++) {
      const u = (x - 16) / 80
      const arch = Math.sin(Math.PI * u)
      // This monotone map keeps both corners fixed even in a three-quarter view.
      const sx = 16 + (80 * ratio * u) / (1 - u + ratio * u)
      const col = Math.floor(sx),
        tx = sx - col
      const from = restingSeam(sx, source)
      const to = restingSeam(x, dest, anchors)
      const rawTop = meanOffset(upper, sx)
      const rawBottom = meanOffset(lower, sx)
      const gap = arch * (centralGap * 1.3 + (rawBottom - rawTop) * 0.36)
      const upperEdge = -gap * 0.4
      const lowerEdge = gap * 0.6
      // Register the interior to the filmed seam and carry the native lip
      // texture out to its measured edges.
      for (let y = 1; y < 83; y++) {
        const inside = unit((y - to - upperEdge) / Math.max(0.01, gap))
        const sy = from + rawTop + (rawBottom - rawTop) * inside
        if (sy < 0 || sy >= 83) continue
        const row = Math.floor(sy),
          ty = sy - row
        const i = 4 * (112 * y + x),
          j = 4 * (112 * row + col)
        if (base[i + 3] < 200) continue
        const w00 = (1 - tx) * (1 - ty) * driver[j + 3],
          w10 = tx * (1 - ty) * driver[j + 7]
        const w01 = (1 - tx) * ty * driver[j + 451],
          w11 = tx * ty * driver[j + 455]
        const alpha = w00 + w10 + w01 + w11

        for (let c = 0; c < 3; c++)
          out[i + c] =
            (driver[j + c] * w00 +
              driver[j + 4 + c] * w10 +
              driver[j + 448 + c] * w01 +
              driver[j + 452 + c] * w11) /
            Math.max(1, alpha)
        const tint = unit((out[i] - out[i + 1] - 24) / 28) * unit((out[i] - 80) / 52)
        for (let c = 0; c < 3; c++) out[i + c] += shift[c] * tint
        const relativeY = y - to
        const cavity =
          unit(Math.min(relativeY - upperEdge, lowerEdge - relativeY) / 1.8 + 0.38) *
          unit(gap / 3) *
          (alpha / 255)
        const displacement = Math.min(lowerEdge, Math.max(upperEdge, relativeY))
        const distance = Math.abs(relativeY - displacement)
        const reach = relativeY < upperEdge ? 16 : 28
        const fall = unit(distance / reach)
        const nativeY = Math.max(
          0,
          Math.min(82, y - displacement * (1 - fall * fall * (3 - 2 * fall)))
        )
        const j0 = 4 * (112 * Math.floor(nativeY) + x)
        const mix = nativeY - Math.floor(nativeY)
        for (let c = 0; c < 3; c++) {
          const lip = base[j0 + c] * (1 - mix) + base[j0 + 448 + c] * mix
          out[i + c] = lip + (out[i + c] - lip) * cavity
        }
        const edge = unit((x - 16) / 10) * unit((96 - x) / 10)
        out[i + 3] = base[i + 3] * edge * unit((reach - distance) / 4)
      }
    }
    donorPixels.putImageData(output, 0, 0)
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
  let lastTime, lastTarget, lastSource, lastPatch, stageWidth, stageHeight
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
          lastPatch = undefined
          schedule()
          return
        }
      }
    } catch {
      /* Retry while this action is being used. */
    }
    nextTrackCheck.set(key, performance.now() + 3000)
  }
  function trackIndex(track, seconds) {
    const times = track.timesMs
    if (!times?.length)
      return Math.max(0, Math.min(track.frames.length - 1, Math.floor(seconds * track.fps + 0.001)))
    let lo = 0,
      hi = times.length
    while (lo + 1 < hi) {
      const mid = (lo + hi) >>> 1
      if (times[mid] <= seconds * 1000 + 0.01) lo = mid
      else hi = mid
    }
    return lo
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
    if (track?.version !== 2 && /^[a-f0-9]{64}$/.test(filename))
      void loadUploadTrack(asset, filename)
    if (!track) return
    const position = video
      ? video.paused || video.seeking
        ? video.currentTime
        : (mediaTime ?? video.currentTime)
      : 0
    const i = trackIndex(track, position)
    if (video && video.readyState < 2) return
    const width = stage.clientWidth,
      height = stage.clientHeight
    if (!width || !height) return false
    if (
      lastTarget === target &&
      lastSource === src &&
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
    lastSource = src
    lastPatch = undefined
    const surface = canvas.value

    const ctx = surface.getContext('2d')
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, surface.width, surface.height)
    const frameIndex =
      video && (video.paused || mediaTime === undefined || !decoded.frame.gpuPatch)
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
    const anchors = corners.length === 13 ? [38, ...corners.slice(6), 38] : undefined
    if (decoded.frame.refPose) {
      drawLocalOpening(ctx, target, transform, dest, decoded.frame.aperture ?? 0.85, anchors)
    } else {
      const [mx, my] = decoded.frame.center || [56, 38]
      if (mx <= 17 || mx >= 95 || !Number.isFinite(mx + my)) return false
      blendDriven(ctx, target, transform, decoded.image, new DOMPoint(mx, my), dest, anchors)
    }
    lastPatch = decoded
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
