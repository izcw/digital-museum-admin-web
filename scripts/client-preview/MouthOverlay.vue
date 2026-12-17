<script setup lang="ts">
  import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
  import {
    createOpenLipSync,
    locateMouth,
    version as engineVersion,
    type Input,
    type Player,
    type Quality
  } from 'openlipsync-browser'
  import { materials, registrations } from './actor-registration'
  import { estimatePose } from '../../src/guide-sdk/lip-audio'
  import { LipMeter, type MeterFrame } from './lip-meter'

  const props = defineProps<{
    frame?: { rms?: number; input: Input; turnId?: string; run?: number } & MeterFrame
    quality: Quality
    inspect: boolean
    labels?: [string, string, string]
    device?: boolean
    mediaBase: string
    guide: { video?: string; motion?: Record<string, string[]> }
  }>()
  const canvas = ref<HTMLCanvasElement>()
  const comparison = ref<HTMLCanvasElement>()
  const canInspect = ref(false)
  const lifetime = new AbortController()
  const { signal } = lifetime
  const registration = registrations(signal, props.mediaBase)
  let player: Player | undefined
  let target: HTMLVideoElement | undefined
  let source = ''
  let standbySource: string | undefined
  let calibration: Awaited<ReturnType<typeof registration>> | undefined
  let videoCallback: number | undefined
  let mediaTime: number | undefined
  let painted: number | undefined
  let message: string | undefined
  let meterTurn: string | undefined
  let meterStart = 0
  const meter = new LipMeter((values) => {
    if (parent !== window) parent.postMessage({ type: 'museum-openlipsync-meter', turnId: meterTurn, startedAt: meterStart, ...values }, location.origin)
  })
  let visible = false
  let originalOpacity = ''
  const warmed = new Set<Quality>()

  function status(error = '') {
    if (message === error || signal.aborted) return
    message = error
    if (canvas.value) canvas.value.dataset.status = error || 'ready'
    if (parent !== window) parent.postMessage({ type: 'museum-openlipsync-status', error, engineVersion }, location.origin)
  }

  function show(next: boolean) {
    if (visible === next || !canvas.value || !target) return
    // OpenLipSync renders the complete native-resolution actor, including WebM alpha.
    // A second copy of the decodable original must never show through the contour.
    if (next) originalOpacity = target.style.opacity
    target.style.opacity = next ? '0' : originalOpacity
    canvas.value.style.visibility = next ? 'visible' : 'hidden'
    visible = next
  }

  function place() {
    const output = canvas.value
    if (!output || !target) return
    const style = getComputedStyle(target)
    // The active decoder and the output share the stage's local (unscaled) CSS box.
    Object.assign(output.style, {
      left: style.left,
      top: style.top,
      width: style.width,
      height: style.height,
      objectFit: style.objectFit,
      objectPosition: style.objectPosition,
      transform: style.transform,
      transformOrigin: style.transformOrigin
    })
  }

  function compare(actor: NonNullable<Input['actor']>) {
    if (!comparison.value || !props.inspect || !target) return
    const box = locateMouth(actor)
    const ctx = comparison.value.getContext('2d')
    if (!ctx || !box || !(box.width > 0)) return
    const span = box.width * 2.2
    // Read both images while the current video texture and WebGL back buffer
    // still refer to this presentation. No CPU pixel transfer during normal playback.
    ctx.clearRect(0, 0, 640, 192)
    for (const side of [0, 1]) {
      const image = side && visible ? canvas.value! : target
      ctx.drawImage(
        image,
        box.x - span / 2,
        box.y - span * 0.3,
        span,
        span * 0.6,
        side * 320,
        0,
        320,
        192
      )
    }
    canInspect.value = true
  }

  let restSince: number | undefined
  function draw() {
    const frame = props.frame
    if (!frame) restSince = undefined
    if (!frame) meter.pause(performance.timeOrigin + performance.now())
    if (
      !target ||
      !calibration ||
      !player ||
      signal.aborted ||
      (!frame && !props.inspect && warmed.has(props.quality))
    )
      return show(false)
    try {
      if (target.readyState < 2 || target.seeking || target.error) return show(false)
      if (target.videoWidth !== calibration.width || target.videoHeight !== calibration.height)
        throw Error('视频与标定尺寸不一致')
      const seconds =
        target.paused || mediaTime === undefined || Math.abs(mediaTime - target.currentTime) > 0.15
          ? target.currentTime
          : mediaTime
      const actor = { video: target, track: calibration.motion, timeMs: seconds * 1000 }
      if (!frame) {
        show(false)
        // Compile the oral material pass and allocate native-size buffers offscreen
        // before the first voiced syllable. This must never count as a painted frame.
        if (!warmed.has(props.quality) && player.draw({ actor, pose: { gap: 0.12 } })) {
          warmed.add(props.quality)
        }
        compare(actor)
        return
      }
      let submitted = player.draw({ ...frame.input, actor })
      // 仅在持续有声且轨迹连续静止时补偿，短暂闭唇保持原样。
      if (submitted && player.atRest && (frame.rms ?? 0) > 0.008) {
        restSince ??= performance.now()
        if (performance.now() - restSince >= 100)
          submitted = player.draw({ actor, pose: estimatePose(frame.sampleMs, undefined, frame.rms) })
      } else restSince = undefined
      show(submitted && !player.atRest)
      if (submitted) {
        meterTurn = frame.session.startsWith('live-') ? frame.turnId : undefined
        meterStart = frame.startedAt
        meter.draw(frame, performance.timeOrigin + performance.now(), visible && player.mouthOpen)
        if (!player.atRest) warmed.add(props.quality)
        status()
        compare(actor)
      }
      if (visible && player.mouthOpen && frame.run !== undefined && painted !== frame.run) {
        painted = frame.run
        if (parent !== window) parent.postMessage(
          {
            type: 'museum-mouth-painted',
            run: painted,
            turnId: frame.turnId,
            at: performance.timeOrigin + performance.now()
          },
          location.origin
        )
      }
    } catch (err) {
      if (!message) console.error('OpenLipSync 绘制', String(err))
      show(false)
      status('合成画面不可用，已保留人物原动作')
    }
  }

  function unbind() {
    show(false)
    target?.removeEventListener('loadeddata', draw)
    target?.removeEventListener('seeked', draw)
    if (target && videoCallback !== undefined) target.cancelVideoFrameCallback(videoCallback)
    videoCallback = mediaTime = undefined
    canInspect.value = false
    calibration = target = undefined
    source = ''
  }

  function bind() {
    const stage = canvas.value?.parentElement
    if (!stage || signal.aborted) return
    // 备用视频加载时一起取回它的标定，换片首帧就能继续合成口型。
    const standby = stage.querySelector<HTMLVideoElement>(
      'video.guide-decoder[src]:not([data-current="true"])'
    )
    if (standby?.src !== standbySource) {
      standbySource = standby?.src
      if (standbySource) void registration(standbySource).catch(() => {})
    }
    // Use the one decoder promoted by the action player. A standby clip
    // remains hidden until its first frame is ready.
    const current = stage.querySelector<HTMLVideoElement>('video[data-current="true"]')
    const src = current?.src || current?.currentSrc
    if (current === target && source === src) return
    unbind()
    if (!current || !src) return
    target = current
    source = src
    place()
    current.addEventListener('loadeddata', draw)
    current.addEventListener('seeked', draw)
    if (current.requestVideoFrameCallback) {
      const presented = (_: number, info: { mediaTime: number }) => {
        if (target !== current || source !== src || signal.aborted) return
        mediaTime = info.mediaTime
        if (!props.frame && (props.inspect || !warmed.has(props.quality))) draw()
        videoCallback = current.requestVideoFrameCallback(presented)
      }
      videoCallback = current.requestVideoFrameCallback(presented)
    }
    void registration(src)
      .then((result) => {
        if (target !== current || source !== src || signal.aborted) return
        calibration = result
        place()
        draw()
      })
      .catch((err) => {
        console.error('OpenLipSync 标定', String(err))
        if (target === current && source === src)
          status('当前动作没有可用的三维口型标定，请重新识别')
      })
  }

  function prefetch() {
    const { motion, video } = props.guide
    // Preload the first transitions; longer playlists load on demand.
    const urls = new Set([video, motion?.idle?.[0], motion?.speaking?.[0]])
    for (const url of urls) if (url) void registration(url).catch(() => {})
  }

  async function loadPlayer(output: HTMLCanvasElement) {
    if (props.device) return createOpenLipSync({ canvas: output, profile: materials, quality: props.quality })
    const url = new URL('ai-debug/guides/zhi-jin/mouth/profile', props.mediaBase)
    const custom = await fetch(url, {
      credentials: 'include',
      signal: AbortSignal.any([signal, AbortSignal.timeout(3000)])
    }).catch(() => null)
    signal.throwIfAborted()
    if (custom?.status === 200) {
      try {
        return await createOpenLipSync({
          canvas: output,
          profile: custom,
          credentials: 'include',
          quality: props.quality
        })
      } catch {
        // A newly published set may have superseded this revision during loading.
        status('无法读取自定义口型素材，已使用内置标定')
      }
    }
    return createOpenLipSync({ canvas: output, profile: materials, quality: props.quality })
  }

  const observer = new MutationObserver(bind)
  onMounted(async () => {
    status()
    const output = canvas.value!
    observer.observe(output.parentElement!, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['data-current', 'src']
    })
    output.addEventListener(
      'webglcontextlost',
      () => {
        warmed.clear()
        show(false)
        status('WebGL 已暂停，暂时保留人物原动作')
      },
      { signal }
    )
    output.addEventListener(
      'webglcontextrestored',
      () => {
        status()
        requestAnimationFrame(draw)
      },
      { signal }
    )
    bind()
    prefetch()
    try {
      const sdk = await loadPlayer(output)
      if (signal.aborted) return sdk.dispose()
      player = sdk
      player.setQuality(props.quality)
      draw()
    } catch (err) {
      console.error('OpenLipSync 初始化', String(err))
      status('OpenLipSync 初始化失败，请检查 WebGL 和人物素材')
    }
  })
  watch(() => props.guide, prefetch)
  watch(
    () => props.inspect,
    () => {
      canInspect.value = false
      draw()
    },
    { flush: 'post' }
  )
  watch(() => props.frame, draw, { flush: 'post' })
  watch(
    () => props.quality,
    (quality) => {
      player?.setQuality(quality)
      draw()
    }
  )
  onBeforeUnmount(() => {
    observer.disconnect()
    lifetime.abort()
    unbind()
    player?.dispose()
  })
</script>

<template>
  <canvas
    ref="canvas"
    class="mouth-overlay"
    data-driver="OpenLipSync"
    :data-version="engineVersion"
    :data-quality="quality"
    aria-label="OpenLipSync 口型合成画面"
    aria-hidden="true"
  />
  <Teleport to="body">
    <div v-if="inspect" v-show="canInspect" class="lip-compare">
      <canvas
        ref="comparison"
        width="640"
        height="192"
        :aria-label="labels?.[2] || '口型同帧对比'"
      />
      <span>{{ labels?.[0] || '原动作' }}</span>
      <span>{{ labels?.[1] || '合成预览' }}</span>
    </div>
  </Teleport>
</template>

<style scoped>
  .mouth-overlay {
    position: absolute;
    pointer-events: none;
    visibility: hidden;
  }

  .lip-compare {
    position: fixed;
    bottom: var(--lip-comparison-bottom, 128px);
    left: clamp(6px, 1.2vw, 18px);
    z-index: 3;
    display: grid;
    grid-template-columns: 1fr 1fr;
    width: min(36vw, 480px);
    overflow: hidden;
    font:
      500 clamp(10px, 1.05vw, 14px) / 2 system-ui,
      sans-serif;
    color: #24364f;
    text-align: center;
    pointer-events: none;
    background: #fff;
    border: 1px solid #dfe7ed;
    border-radius: 12px;
    box-shadow: 0 6px 20px #273c581a;
  }

  .lip-compare canvas {
    grid-column: 1 / -1;
    width: 100%;
    background: #e7eef6;
  }

  .lip-compare::after {
    position: absolute;
    left: 50%;
    height: 100%;
    content: '';
    border-left: 1px solid #fff;
  }
</style>
