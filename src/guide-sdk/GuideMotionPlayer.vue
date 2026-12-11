<script setup lang="ts">
  import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
  import { createVideoTransport } from '@kiosk/features/digital-human/video-transport'
  import type { StageGuide, MotionGroup } from './stage-conversation'

  const props = defineProps<{
    guide: StageGuide
    group: MotionGroup
    interaction?: 'idle' | 'listening' | 'thinking' | 'speaking'
    plannedGroup?: (remaining: number, peakFor: (group: MotionGroup) => number) => MotionGroup
  }>()
  const first = ref<HTMLVideoElement>()
  const second = ref<HTMLVideoElement>()
  const visible = ref(false)
  const clips = computed(() => {
    const motion = props.guide.motion
    const idle = motion?.idle?.filter(Boolean) || []
    return {
      ...motion,
      idle: idle.length ? idle : props.guide.video ? [props.guide.video] : [],
      listening: motion?.listening?.filter(Boolean) || [],
      speaking: motion?.speaking?.filter(Boolean) || []
    }
  })
  const failed = new Set<string>()
  let transport: ReturnType<typeof createVideoTransport> | undefined
  let active: { group: MotionGroup; index: number; source: string } | undefined

  function next(advance: boolean) {
    const video = [first.value, second.value].find((el) => el?.dataset.current === 'true')
    const remaining =
      advance && video && Number.isFinite(video.duration)
        ? Math.max(0, video.duration - video.currentTime)
        : 0
    const desired =
      props.plannedGroup?.(remaining, (group) => {
        const count = clips.value[group]?.length || 1
        const index = active?.group === group ? (active.index + Number(advance)) % count : 0
        return props.guide.motionPeaks?.[group]?.[index] ?? 0.7
      }) ?? props.group
    const groups: MotionGroup[] =
      desired === 'idle'
        ? ['idle']
        : [
              'greeting',
              'pointing',
              'pointingLeft',
              'pointingRight',
              'emphasis',
              'farewell'
            ].includes(desired)
          ? [desired, 'speaking', 'idle']
          : [desired, 'idle']
    for (const group of groups) {
      const sources = clips.value[group] ?? []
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
  function prepareFollowing() {
    const current = [first.value, second.value].find((el) => el?.dataset.current === 'true')
    const following = next(true)
    if (!current || !following) return
    current.loop = following.source === active?.source
    if (!current.loop) transport?.preload(following.source)
  }
  watch(clips, prepareFollowing)
  // Neutral poses can hand over at the first decoded frame of the new state.
  // A running speaking gesture finishes its return before handing back to idle.
  watch(
    () => props.interaction,
    (nextState, before) => {
      if (nextState === 'listening' || before !== 'speaking') play()
    }
  )
  watch([() => props.group, () => props.plannedGroup], () => (active ? prepareFollowing() : play()))
  onMounted(() => {
    if (!first.value || !second.value) return
    transport = createVideoTransport([first.value, second.value], {
      ready() {
        visible.value = true
        prepareFollowing()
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
