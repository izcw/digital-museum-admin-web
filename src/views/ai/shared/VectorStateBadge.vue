<template>
  <span class="vector-state" :class="'tone-' + state.type" :title="state.detail || state.label">
    <span class="state-dot" aria-hidden="true"></span>{{ state.label }}
  </span>
</template>
<script setup lang="ts">
  defineProps<{
    state: { type: 'success' | 'warning' | 'danger' | 'info'; label: string; detail?: string }
  }>()
</script>
<style scoped>
  .vector-state {
    display: inline-flex;
    gap: 5px;
    align-items: center;
    max-width: 100%;
    padding: 2px 8px;
    font-size: 12px;
    font-weight: 500;
    line-height: 18px;
    white-space: nowrap;
    border-radius: 5px;
  }

  .state-dot {
    flex: none;
    width: 5px;
    height: 5px;
    background: currentcolor;
    border-radius: 50%;
  }

  .tone-success {
    color: var(--el-color-success-dark-2);
    background: var(--el-color-success-light-9);
  }

  .tone-info {
    color: var(--el-text-color-regular);
    background: var(--el-fill-color);
  }

  .tone-warning {
    color: var(--el-color-warning-dark-2);
    background: var(--el-color-warning-light-9);
  }

  .tone-danger {
    color: var(--el-color-danger-dark-2);
    background: var(--el-color-danger-light-9);
  }
</style>
