<template>
  <article class="voice-card" :class="{ selected }">
    <button
      class="pick"
      type="button"
      :aria-pressed="selected"
      :title="voice.name"
      @click="emit('select')"
    >
      <VoiceAvatar :age="voice.age" :gender="voice.gender" />
      <span class="ellipsis">{{ voice.name }}</span>
      <ElIcon v-if="selected" class="selected-mark"><Check /></ElIcon>
    </button>
    <span class="voice-id ellipsis" :title="voice.id">{{ voice.id }}</span>
    <p class="description" :title="voice.description">{{ voice.description }}</p>
    <div ref="tagRow" class="tag-row">
      <span
        v-for="(tag, i) in tags"
        :key="tag"
        class="tag"
        :class="{
          language: voice.languages?.includes(tag),
          clipped: i >= visibleCount
        }"
        :aria-hidden="i >= visibleCount || undefined"
        >{{ uiText(tag) }}</span
      >
      <span ref="counter" class="more clipped" aria-hidden="true">+{{ tags.length }}</span>
      <ElPopover
        v-if="hiddenCount"
        placement="top"
        trigger="click"
        :width="300"
        :persistent="false"
        :popper-style="{ maxWidth: 'calc(100vw - 24px)' }"
      >
        <template #reference>
          <button
            class="more"
            type="button"
            :aria-label="uiText('查看{0}详情，另有 {1} 个标签', voice.name, hiddenCount)"
            >+{{ hiddenCount }}</button
          >
        </template>
        <div class="detail">
          <strong>{{ voice.name }}</strong>
          <div class="voice-id">{{ voice.id }}</div>
          <p>{{ voice.description || uiText('暂无描述') }}</p>
          <div class="detail-tags">
            <span
              v-for="tag in tags"
              :key="tag"
              class="tag"
              :class="{ language: voice.languages?.includes(tag) }"
              >{{ uiText(tag) }}</span
            >
          </div>
        </div>
      </ElPopover>
    </div>
  </article>
</template>

<script setup lang="ts">
  import { uiText } from '@/locales/labels'
  import { Check } from '@element-plus/icons-vue'
  import { useResizeObserver } from '@vueuse/core'
  import type { ModelVoice } from '@/api/ai-models'
  import VoiceAvatar from '@/guide-sdk/VoiceAvatar.vue'

  const props = defineProps<{ voice: ModelVoice; selected: boolean }>()
  const emit = defineEmits<{ select: [] }>()
  const tags = computed(() => [
    ...new Set([
      ...(props.voice.languages?.length ? props.voice.languages : [uiText('语种未标注')]),
      props.voice.type,
      ...(props.voice.tags || [])
    ])
  ])
  const tagRow = ref<HTMLElement>()
  const counter = ref<HTMLElement>()
  const visibleCount = ref(Infinity)
  const hiddenCount = computed(() => Math.max(0, tags.value.length - visibleCount.value))

  function fitTags() {
    const row = tagRow.value
    if (!row || !counter.value || !row.clientWidth) return
    const gap = parseFloat(getComputedStyle(row).columnGap)
    const widths = Array.from(
      row.querySelectorAll<HTMLElement>(':scope > .tag'),
      (tag) => tag.getBoundingClientRect().width
    )
    const limit = row.getBoundingClientRect().width
    const counterWidth = counter.value.getBoundingClientRect().width
    let count = widths.length
    let used = widths.reduce((sum, width) => sum + width + gap, -gap)
    if (used > limit) {
      used += gap + counterWidth
      while (count && used > limit) used -= widths[--count] + gap
    }
    visibleCount.value = count
  }
  useResizeObserver(tagRow, fitTags)
  watch(tags, fitTags, { flush: 'post' })
</script>

<style scoped>
  .voice-card {
    position: relative;
    display: grid;
    gap: 4px;
    align-content: start;
    min-width: 0;
    padding: 10px 12px;
    color: var(--el-text-color-primary);
    background: var(--el-bg-color);
    border: 1px solid var(--el-border-color-light);
    border-radius: 10px;
  }

  .voice-card:hover,
  .voice-card:focus-within,
  .voice-card.selected {
    border-color: var(--el-color-primary);
  }

  .voice-card.selected {
    background: linear-gradient(125deg, var(--el-color-primary-light-9), var(--el-bg-color) 80%);
    box-shadow: inset 0 0 0 1px var(--el-color-primary);
  }

  .pick {
    display: flex;
    gap: 7px;
    align-items: center;
    min-width: 0;
    padding: 0;
    font: inherit;
    font-size: 14px;
    font-weight: 600;
    line-height: 20px;
    color: inherit;
    text-align: start;
    cursor: pointer;
    background: transparent;
    border: 0;
  }

  .pick::after {
    position: absolute;
    inset: 0;
    z-index: 1;
    content: '';
  }

  .pick .selected-mark {
    flex: none;
    width: 16px;
    height: 16px;
    margin-left: auto;
    font-size: 12px;
    color: white;
    background: var(--el-color-primary);
    border-radius: 50%;
  }

  .ellipsis {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .voice-id {
    font: 12px/16px monospace;
    color: var(--el-text-color-secondary);
  }

  .description,
  .detail p {
    margin: 0;
    font-size: 12px;
    line-height: 18px;
    color: var(--el-text-color-regular);
    overflow-wrap: anywhere;
  }

  .description {
    display: -webkit-box;
    height: 36px;
    overflow: hidden;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
  }

  .tag-row,
  .detail-tags {
    display: flex;
    gap: 4px;
    align-items: center;
  }

  .tag-row {
    position: relative;
    min-width: 0;
    height: 20px;
    overflow: hidden;
  }

  .tag,
  .more {
    display: inline-block;
    flex: none;
    padding: 1px 6px;
    font: inherit;
    font-size: 12px;
    line-height: 18px;
    color: var(--el-text-color-regular);
    white-space: nowrap;
    background: var(--el-fill-color-light);
    border: 0;
    border-radius: 4px;
  }

  .tag.language {
    color: var(--el-color-primary);
    background: var(--el-color-primary-light-9);
  }

  .more {
    position: relative;
    z-index: 2;
    min-width: 32px;
    font-variant-numeric: tabular-nums;
    text-align: center;
    cursor: pointer;
  }

  .more:hover,
  .more:focus-visible {
    color: var(--el-color-primary);
  }

  .clipped {
    position: absolute;
    pointer-events: none;
    visibility: hidden;
  }

  .detail {
    display: grid;
    gap: 6px;
    max-height: 65vh;
    overflow-y: auto;
    overflow-wrap: anywhere;
  }

  .detail-tags {
    flex-wrap: wrap;
  }

  .detail-tags .tag {
    max-width: 100%;
    overflow-wrap: anywhere;
    white-space: normal;
  }
</style>
