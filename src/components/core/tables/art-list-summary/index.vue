<!-- 统计不占用搜索栏。设备监控的统计项同时是状态筛选按钮。 -->
<template>
  <div class="art-list-summary">
    <div class="summary-grid" :style="{ '--count': items.length }">
      <component
        :is="item.key ? 'button' : 'div'"
        v-for="item in items"
        :key="item.key || item.label"
        :type="item.key ? 'button' : undefined"
        :aria-pressed="item.key ? item.key === active : undefined"
        class="summary-entry"
        @click="item.key && emit('select', item.key)"
      >
        <span class="summary-icon" :class="item.tone || 'primary'">
          <ArtSvgIcon :icon="item.icon" />
        </span>
        <span class="summary-copy">
          <strong
            >{{ item.value }}<small v-if="item.unit">{{ item.unit }}</small></strong
          >
          <span>{{ item.label }}</span>
          <small v-if="item.hint">{{ item.hint }}</small>
        </span>
      </component>
    </div>
  </div>
</template>

<script setup lang="ts" generic="T extends string = string">
  defineProps<{
    items: {
      key?: T
      label: string
      value: number | string
      icon: string
      tone?: string
      hint?: string
      unit?: string
    }[]
    active?: T
  }>()
  const emit = defineEmits<{ select: [key: T] }>()
</script>

<style scoped lang="scss">
  .art-list-summary {
    margin-bottom: 14px;
    container-type: inline-size;
  }

  .summary-grid {
    display: grid;
    grid-template-columns: repeat(var(--count), minmax(0, 1fr));
    gap: 12px;
  }

  .summary-entry {
    display: flex;
    gap: 12px;
    align-items: center;
    padding: 12px 16px;
    font-size: 13px;
    color: var(--el-text-color-regular);
    text-align: left;
    background: var(--el-bg-color);
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 8px;
  }

  button.summary-entry {
    cursor: pointer;

    &:hover,
    &[aria-pressed='true'] {
      border-color: var(--el-color-primary);
    }

    &:focus-visible {
      outline: 2px solid var(--el-color-primary);
      outline-offset: 2px;
    }
  }

  .summary-copy {
    display: grid;
    gap: 3px;
    min-width: 0;
    line-height: 1.4;
    overflow-wrap: anywhere;

    strong {
      font-size: 21px;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
      line-height: 1.2;
      color: var(--el-text-color-primary);
    }

    small {
      font-size: 12px;
      font-weight: 400;
      color: var(--el-text-color-secondary);
    }

    strong small {
      margin-left: 5px;
    }
  }

  .summary-icon {
    display: grid;
    flex: none;
    place-items: center;
    width: 40px;
    height: 40px;
    font-size: 21px;
    color: var(--el-text-color-secondary);
    background: var(--el-fill-color-light);
    border-radius: 8px;

    @each $tone in primary, success, warning, danger {
      &.#{$tone} {
        color: var(--el-color-#{$tone});
        background: var(--el-color-#{$tone}-light-9);
      }
    }
  }

  @container (width < 920px) {
    .summary-entry {
      gap: 8px;
      padding: 10px;
    }

    .summary-icon {
      width: 30px;
      height: 30px;
      font-size: 17px;
    }
  }

  @container (width < 720px) {
    .summary-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px;
    }

    .summary-copy strong {
      font-size: 18px;
    }
  }

  @container (width < 320px) {
    .summary-icon {
      display: none;
    }
  }
</style>
