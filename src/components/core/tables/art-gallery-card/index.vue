<!-- 图片列表沿用用户管理的工具栏，仅显示适用于卡片的操作。 -->
<template>
  <ElCard class="art-table-card art-list-card" :class="{ 'has-pagination': $slots.pagination }">
    <ArtTableHeader layout="refresh,fullscreen" :loading="loading" @refresh="emit('refresh')">
      <template #left><slot name="actions" /></template>
    </ArtTableHeader>
    <div v-if="$slots.pagination" ref="results" class="gallery-results">
      <slot />
    </div>
    <slot v-else />
    <slot name="pagination" />
  </ElCard>
</template>

<script setup lang="ts">
  import { ref, watch } from 'vue'

  const props = defineProps<{ loading?: boolean; page?: number }>()
  const results = ref<HTMLElement>()
  watch(
    () => props.page,
    () => results.value?.scrollTo({ top: 0 })
  )
  const emit = defineEmits<{ refresh: [] }>()
</script>

<style scoped>
  .art-table-header {
    margin-bottom: 10px;
  }

  .has-pagination :deep(> .el-card__body) {
    display: flex;
    flex-direction: column;
  }

  .gallery-results {
    flex: 1 1 auto;
    min-height: 180px;
    overflow: auto;
  }
</style>
