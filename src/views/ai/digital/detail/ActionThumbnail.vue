<template>
  <span ref="frame" class="thumbnail" aria-hidden="true">
    <canvas v-show="ready" ref="canvas" />
    <img v-if="!ready" :src="fallback" alt="" />
    <slot
      ><ElIcon class="play-mark"><CaretRight /></ElIcon
    ></slot>
  </span>
</template>

<script setup lang="ts">
  import { onMounted, onBeforeUnmount, ref } from 'vue'
  import { CaretRight } from '@element-plus/icons-vue'
  import { actionVideoUrl, type ActionVideo } from './action-groups'

  const props = defineProps<{ video: ActionVideo; fallback: string }>()
  const frame = ref<HTMLElement>()
  const canvas = ref<HTMLCanvasElement>()
  const ready = ref(false)
  let observer: IntersectionObserver | undefined
  let decoder: HTMLVideoElement | undefined
  let timeout: number | undefined

  function releaseDecoder() {
    window.clearTimeout(timeout)
    if (!decoder) return
    const url = decoder.src
    decoder.onloadeddata = decoder.onseeked = decoder.onerror = null
    decoder.removeAttribute('src')
    decoder.load()
    if (url.startsWith('blob:')) URL.revokeObjectURL(url)
    decoder = undefined
  }
  function capture() {
    const target = canvas.value
    const context = target?.getContext('2d')
    if (decoder && target && context && decoder.videoWidth && decoder.videoHeight) {
      const scale = Math.min(1, 240 / Math.max(decoder.videoWidth, decoder.videoHeight))
      target.width = Math.max(1, Math.round(decoder.videoWidth * scale))
      target.height = Math.max(1, Math.round(decoder.videoHeight * scale))
      context.drawImage(decoder, 0, 0, target.width, target.height)
      ready.value = true
    }
    releaseDecoder()
  }
  function extract() {
    decoder = document.createElement('video')
    decoder.muted = true
    decoder.playsInline = true
    decoder.preload = 'auto'
    decoder.onerror = releaseDecoder
    decoder.onloadeddata = () => {
      if (!decoder) return
      const time = Math.min(0.6, decoder.duration / 2)
      if (Number.isFinite(time) && time > 0) {
        decoder.onseeked = capture
        decoder.currentTime = time
      } else capture()
    }
    timeout = window.setTimeout(releaseDecoder, 15000)
    decoder.src = actionVideoUrl(props.video)
  }
  onMounted(() => {
    if (!frame.value) return
    observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        observer?.disconnect()
        extract()
      },
      { rootMargin: '160px' }
    )
    observer.observe(frame.value)
  })
  onBeforeUnmount(() => {
    observer?.disconnect()
    releaseDecoder()
  })
</script>

<style scoped>
  .thumbnail {
    position: relative;
    display: grid;
    flex: none;
    place-items: center;
    width: 100%;
    aspect-ratio: 1.22;
    overflow: hidden;
    background: radial-gradient(ellipse at 50% 34%, #f8f9fc, #e8edf4);
  }

  canvas,
  img {
    position: absolute;
    inset: 0;
    display: block;
    width: 100%;
    height: 100%;
    object-fit: contain;
  }

  .play-mark {
    position: absolute;
    right: 6px;
    bottom: 6px;
    width: 22px;
    height: 22px;
    font-size: 15px;
    color: white;
    background: rgb(39 55 80 / 76%);
    border-radius: 50%;
  }
</style>
