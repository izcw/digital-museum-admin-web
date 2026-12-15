<template>
  <VueDraggable
    class="category-list"
    :model-value="items"
    :handle="'.' + level + '-grip'"
    :draggable="'.' + level + '-entry'"
    :disabled="level === 'era' || items.length < 2"
    :force-fallback="true"
    :fallback-tolerance="5"
    :animation="reduceMotion ? 0 : 180"
    easing="cubic-bezier(0.22, 1, 0.36, 1)"
    ghost-class="sort-placeholder"
    @update:model-value="emit('reorder', $event)"
  >
    <div v-for="(name, index) in items" :key="name" :class="level + '-entry'">
      <div class="category-row" :class="{ current: name === active }">
        <button
          v-if="groups?.includes(name)"
          type="button"
          class="disclosure"
          :aria-label="
            name === expanded ? uiText('收起{0}', uiText(name)) : uiText('展开{0}', uiText(name))
          "
          :aria-expanded="name === expanded"
          @click="emit('toggle', name)"
          ><ElIcon><ArrowDown v-if="name === expanded" /><ArrowRight v-else /></ElIcon
        ></button>
        <button
          type="button"
          class="category-link"
          :aria-current="name === active ? 'true' : undefined"
          @click="emit('select', name)"
        >
          <ElIcon v-if="!groups?.includes(name)"
            ><component :is="icons.get(name) || Folder"
          /></ElIcon>
          <span class="category-label" :title="uiText(name)">{{ uiText(name) }}</span>
          <span class="count">{{ counts.get(name) || 0 }}</span>
        </button>
        <span
          v-if="level === 'era'"
          class="order-lock order-indicator"
          role="img"
          :aria-label="uiText('年代顺序已锁定')"
          :title="uiText('年代顺序已锁定')"
        >
          <ElIcon><Lock /></ElIcon>
        </span>
        <button
          v-else
          type="button"
          class="category-grip order-indicator"
          :class="level + '-grip'"
          :aria-label="uiText('调整{0}的顺序', uiText(name))"
          :title="uiText('拖拽排序，或使用上下方向键')"
          @keydown.up.prevent="move(index, -1)"
          @keydown.down.prevent="move(index, 1)"
          ><span aria-hidden="true"></span
        ></button>
      </div>
      <slot v-if="name === expanded" :category="name" />
    </div>
  </VueDraggable>
</template>

<script setup lang="ts">
  import { uiText } from '@/locales/labels'
  import { usePreferredReducedMotion } from '@vueuse/core'
  import { computed, type Component } from 'vue'
  import { VueDraggable } from 'vue-draggable-plus'
  import {
    ArrowDown,
    ArrowRight,
    ChatDotRound,
    Clock,
    Compass,
    Connection,
    DataAnalysis,
    Flag,
    Folder,
    Lock,
    Location,
    Magnet,
    Reading,
    School,
    Sunny
  } from '@element-plus/icons-vue'

  const props = defineProps<{
    level: 'topic' | 'subject' | 'material' | 'era'
    items: string[]
    counts: Map<string, number>
    active: string | null
    groups?: readonly string[]
    expanded?: string | null
  }>()
  const emit = defineEmits<{
    select: [name: string]
    toggle: [name: string]
    reorder: [names: string[]]
  }>()
  const icons = new Map<string, Component>([
    ['语文', Reading],
    ['数学', DataAnalysis],
    ['英语', ChatDotRound],
    ['物理', Magnet],
    ['化学', Connection],
    ['生物', Sunny],
    ['历史', Clock],
    ['地理', Location],
    ['政治', Flag],
    ['科学', Compass],
    ['综合', School]
  ])
  const motionPreference = usePreferredReducedMotion()
  const reduceMotion = computed(() => motionPreference.value === 'reduce')

  function move(index: number, delta: number) {
    const target = index + delta
    if (target < 0 || target >= props.items.length) return
    const next = [...props.items]
    next.splice(target, 0, ...next.splice(index, 1))
    emit('reorder', next)
  }
</script>

<style scoped lang="scss">
  .category-list {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 3px;
    min-width: 0;
  }

  .category-list > div,
  .category-row,
  .category-label {
    min-width: 0;
  }

  .category-row {
    display: flex;
    align-items: center;
    padding-inline: 5px;
    color: var(--el-text-color-regular);
    border-radius: 7px;

    &:hover,
    &:focus-within {
      background: var(--el-fill-color-light);
    }

    &.current {
      color: var(--el-color-primary);
      background: var(--el-color-primary-light-9);
    }
  }

  button {
    display: flex;
    align-items: center;
    font: inherit;
    color: inherit;
    cursor: pointer;
    background: transparent;
    border: 0;
    border-radius: 4px;

    &:focus-visible {
      outline: 2px solid var(--el-color-primary);
      outline-offset: -2px;
    }
  }

  .category-link {
    flex: 1;
    gap: 9px;
    min-width: 0;
    padding: 10px 4px;
    font-size: 14px;
    text-align: start;

    .el-icon {
      flex: none;
    }
  }

  .category-label {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .count {
    flex: none;
    margin-inline-start: auto;
    font-size: 12px;
    font-variant-numeric: tabular-nums;
  }

  .disclosure {
    justify-content: center;
    width: 18px;
    height: 30px;
    padding: 0;
    font-size: 12px;
  }

  .category-grip {
    flex: none;
    justify-content: center;
    width: 20px;
    height: 28px;
    padding: 0;
    color: var(--el-text-color-secondary);
    touch-action: none;
    cursor: grab;

    span {
      width: 8px;
      height: 12px;
      background: radial-gradient(circle at 2px 2px, currentcolor 1.2px, transparent 1.3px) 0 0 /
        4px 4px;
    }

    &:active {
      cursor: grabbing;
    }
  }

  .order-lock {
    display: grid;
    flex: 0 0 20px;
    place-items: center;
    font-size: 13px;
    color: var(--el-text-color-secondary);
  }

  .order-indicator {
    opacity: 0;
  }

  .category-row:hover > .order-indicator,
  .category-row:focus-within > .order-indicator {
    opacity: 1;
  }

  .sort-placeholder {
    background: var(--el-color-primary-light-9);
    opacity: 0.45;
  }

  @media (hover: none) {
    .order-indicator {
      opacity: 1;
    }
  }
</style>
