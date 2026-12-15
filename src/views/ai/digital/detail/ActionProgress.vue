<script setup lang="ts">
  import { uiText } from '@/locales/labels'
  import { ref, watch } from 'vue'

  const props = defineProps<{ player: HTMLVideoElement; name: string }>()
  const fill = ref<HTMLElement>()
  const seconds = ref(0)
  const total = ref(0)

  watch(
    [() => props.player, fill],
    ([video, bar], _, onCleanup) => {
      if (!bar) return
      let frame = 0
      function paint() {
        const duration = Number.isFinite(video.duration) ? video.duration : 0
        const time = Math.min(duration, video.currentTime)
        bar!.style.transform = 'scaleX(' + (duration ? time / duration : 0) + ')'
        seconds.value = Math.round(time * 10) / 10
        total.value = duration
      }
      function tick() {
        frame = 0
        paint()
        if (!video.paused && !video.ended && !document.hidden) frame = requestAnimationFrame(tick)
      }
      function sync() {
        cancelAnimationFrame(frame)
        tick()
      }
      const events = ['playing', 'pause', 'ended', 'seeked', 'durationchange', 'loadedmetadata']
      for (const event of events) video.addEventListener(event, sync)
      document.addEventListener('visibilitychange', sync)
      sync()
      onCleanup(() => {
        cancelAnimationFrame(frame)
        for (const event of events) video.removeEventListener(event, sync)
        document.removeEventListener('visibilitychange', sync)
      })
    },
    { flush: 'post', immediate: true }
  )
</script>
<template>
  <span v-show="total > 0" class="clip-progress">
    <span class="timecode">{{ uiText('{0} / {1} 秒', seconds.toFixed(1), total.toFixed(1)) }}</span>
    <span
      class="track"
      role="progressbar"
      :aria-label="name + uiText('播放进度')"
      :aria-valuemin="0"
      :aria-valuemax="total"
      :aria-valuenow="seconds"
    >
      <span ref="fill" class="fill" />
    </span>
  </span>
</template>
<style scoped>
  .clip-progress {
    position: absolute;
    inset: auto 0 0;
    display: grid;
    gap: 6px;
    justify-items: end;
  }

  .timecode {
    padding: 2px 7px;
    margin-right: 8px;
    font: 500 11px/1.55 var(--el-font-family, sans-serif);
    font-variant-numeric: tabular-nums;
    color: white;
    background: #263752df;
    border-radius: 5px;
  }

  .track,
  .fill {
    display: block;
    width: 100%;
    height: 3px;
  }

  .track {
    background: var(--el-color-primary-light-8);
  }

  .fill {
    background: var(--el-color-primary);
    transform: scaleX(0);
    transform-origin: left center;
    will-change: transform;
  }
</style>
