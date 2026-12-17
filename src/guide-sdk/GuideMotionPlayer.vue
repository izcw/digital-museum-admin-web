<script setup lang="ts">
  import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
  import { createVideoTransport } from '@kiosk/features/digital-human/video-transport'
  import type { StageGuide, MotionGroup } from './stage-conversation'

  const props = defineProps<{
    guide: StageGuide
    group: MotionGroup
    replaySource?: string
    // undefined 沿用当前播放顺序，null 表示剩余音频无需下一段。
    replayNextSource?: string | null
    bufferLoops?: boolean
    interaction?: 'idle' | 'listening' | 'thinking' | 'speaking'
    plannedGroup?: (remaining: number, peakFor: (group: MotionGroup) => number) => MotionGroup
  }>()
  const emit = defineEmits<{ current: [video: HTMLVideoElement | undefined] }>()
  const first = ref<HTMLVideoElement>()
  const second = ref<HTMLVideoElement>()
  const visible = ref(false)
  const unavailable = ref(false)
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
  const currentVideo = () =>
    [first.value, second.value].find((el) => el?.dataset.current === 'true')

  function recordedClip(source?: string) {
    // A recording can request a clip but cannot resurrect a removed action.
    if (source && !failed.has(source)) {
      for (const group of Object.keys(clips.value) as MotionGroup[]) {
        const index = clips.value[group]?.indexOf(source) ?? -1
        if (index >= 0) return { group, index, source }
      }
    }
  }
  function queuedClip() {
    if (!props.replaySource || props.replaySource !== active?.source) return
    if (props.replayNextSource === null) return null
    if (props.replayNextSource !== props.replaySource) return recordedClip(props.replayNextSource)
  }
  function next(advance: boolean) {
    const recorded = recordedClip(props.replaySource)
    if (recorded) return recorded
    const video = currentVideo()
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
      unavailable.value = true
      emit('current', undefined)
    } else if (
      advance ||
      item.source !== active?.source ||
      item.group !== active?.group ||
      currentVideo()?.ended
    ) {
      unavailable.value = false
      active = item
      transport.play(item.source)
    }
  }
  function prepareFollowing() {
    const current = currentVideo()
    if (!current) return
    const queued = queuedClip()
    if (queued === null) {
      current.loop = false
      return
    }
    const following = queued ?? next(true)
    if (!following) return
    // 透明视频原生循环会让当前解码器回跳，短暂丢失可供口型合成的画面。
    // 播报时让另一台解码器预先停在首帧，收到 ended 后原子切换。
    current.loop = !props.bufferLoops && following.source === active?.source
    if (!current.loop) transport?.preload(following.source)
  }
  watch(clips, (nextClips) => {
    // A new preview resolution can change clip URLs without changing the
    // interaction. Keep the outgoing decoder visible until its replacement commits.
    const current = active?.source
    if (!current || !Object.values(nextClips).some((urls) => urls?.includes(current))) play()
    else prepareFollowing()
  })
  watch(
    () => props.replaySource,
    () => play()
  )
  // Neutral poses can hand over at the first decoded frame of the new state.
  // A running speaking gesture finishes its return before handing back to idle.
  watch(
    () => props.interaction,
    (nextState, before) => {
      if (nextState === 'listening' || before !== 'speaking') play()
    }
  )
  watch(
    [
      () => props.group,
      () => props.plannedGroup,
      () => props.bufferLoops,
      () => props.replayNextSource
    ],
    () => (active ? prepareFollowing() : play())
  )
  onMounted(() => {
    if (!first.value || !second.value) return
    transport = createVideoTransport([first.value, second.value], {
      ready() {
        visible.value = true
        emit('current', currentVideo())
        prepareFollowing()
      },
      ended() {
        // 回播以原声为准。若片尾略早于切换点，保留末帧和已解码的下一段，
        // 由 replaySource 变化接管，避免在两帧之间重新播放上一段。
        if (queuedClip() === undefined) play(true)
      },
      error() {
        if (active) failed.add(active.source)
        play()
      }
    })
    play()
  })
  onBeforeUnmount(() => {
    emit('current', undefined)
    transport?.dispose()
  })
</script>
<template>
  <div class="guide-motion-player" role="img" :aria-label="guide.name">
    <img v-if="!visible && guide.avatar" class="selected-portrait" :src="guide.avatar" alt="" />
    <slot v-else-if="unavailable" name="unavailable" />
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
  /* Restore trimmed action frames to the original full-body canvas. */
  .guide-motion-player {
    container-type: size;
  }

  .guide-motion-player > video[src$='/actions/preview/a-yang-idle-01.webm'],
  .guide-motion-player > video[src$='/actions/preview/compact/a-yang-idle-01.webm'] {
    --action-pixel: min(100cqw / 1080, 100cqh / 1920);

    inset: auto;
    bottom: calc(92 * var(--action-pixel));
    left: calc(50% - 256 * var(--action-pixel));
    width: calc(496 * var(--action-pixel));
    height: calc(1680 * var(--action-pixel));
    object-fit: contain;
  }

  .guide-motion-player > video[src$='/actions/preview/a-yang-explain-01.webm'] {
    --action-pixel: min(100cqw / 720, 100cqh / 1280);

    inset: auto;
    bottom: calc(60 * var(--action-pixel));
    left: calc(50% - 200 * var(--action-pixel));
    width: calc(384 * var(--action-pixel));
    height: calc(1120 * var(--action-pixel));
    object-fit: contain;
  }

</style>
