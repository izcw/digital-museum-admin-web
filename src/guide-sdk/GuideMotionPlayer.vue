<script setup lang="ts">
  import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
  import { createVideoTransport } from '@kiosk/features/digital-human/video-transport'
  import type { StageGuide, MotionGroup } from './stage-conversation'

  const props = defineProps<{ guide: StageGuide; group: MotionGroup }>()
  const first = ref<HTMLVideoElement>()
  const second = ref<HTMLVideoElement>()
  const visible = ref(false)
  const clips = computed(() => {
    const motion = props.guide.motion
    const idle = motion?.idle?.filter(Boolean) || []
    return {
      idle: idle.length ? idle : props.guide.video ? [props.guide.video] : [],
      listening: motion?.listening?.filter(Boolean) || [],
      speaking: motion?.speaking?.filter(Boolean) || []
    }
  })
  const failed = new Set<string>()
  let transport: ReturnType<typeof createVideoTransport> | undefined
  let active: { group: MotionGroup; index: number; source: string } | undefined

  function next(advance: boolean) {
    const desired = props.group
    const groups: MotionGroup[] = desired === 'idle' ? ['idle'] : [desired, 'idle']
    for (const group of groups) {
      const sources = clips.value[group]
      const start = active?.group === group ? active.index + Number(advance) : 0
      for (let offset = 0; offset < sources.length; offset++) {
        const index = (start + offset) % sources.length
        const source = sources[index]
        if (source && !failed.has(source)) return { group, index, source }
      }
    }
    const fallback = props.guide.video
    if (fallback && !failed.has(fallback))
      return { group: 'idle' as const, index: -1, source: fallback }
  }
  function play(advance = false) {
    if (!transport) return
    const item = next(advance)
    if (!item) {
      transport.stop()
      active = undefined
      visible.value = false
    } else if (advance || item.source !== active?.source || item.group !== active?.group) {
      active = item
      transport.play(item.source)
    }
  }
  watch(
    () => props.group,
    () => play()
  )
  onMounted(() => {
    if (!first.value || !second.value) return
    transport = createVideoTransport([first.value, second.value], {
      ready() {
        visible.value = true
        const following = next(true)
        if (following) transport?.preload(following.source)
      },
      ended: () => play(true),
      error() {
        if (active) failed.add(active.source)
        play()
      }
    })
    play()
  })
  onBeforeUnmount(() => transport?.dispose())
</script>
<template>
  <div class="guide-motion-player" role="img" :aria-label="guide.name">
    <img v-if="!visible && guide.avatar" class="selected-portrait" :src="guide.avatar" alt="" />
    <video ref="first" class="guide-decoder" preload="auto" muted playsinline aria-hidden="true" />
    <video ref="second" class="guide-decoder" preload="auto" muted playsinline aria-hidden="true" />
  </div>
</template>
<style scoped>
  .guide-motion-player,
  .guide-motion-player > * {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
    object-fit: contain;
    object-position: center bottom;
  }

  .guide-decoder {
    opacity: 0;
  }

  .guide-decoder[data-current='true'] {
    opacity: 1;
  }
</style>
