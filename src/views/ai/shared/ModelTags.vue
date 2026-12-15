<template>
  <div v-if="tags?.length" class="model-tags">
    <ElTag v-for="tag in tags" :key="tag" size="small">
      <span v-if="capabilities && icons[tag]" class="capability-tag">
        <component :is="icons[tag]" :width="14" :height="14" aria-hidden="true" />
        {{ uiText(tag) }}
      </span>
      <template v-else>{{ uiText(tag) }}</template>
    </ElTag>
  </div>
  <template v-else>—</template>
</template>

<script setup lang="ts">
  import { uiText } from '@/locales/labels'
  import type { Component } from 'vue'
  import { Share } from '@element-plus/icons-vue'
  import { capabilityIcons } from '../llm/types'

  defineProps<{ tags: string[]; capabilities?: boolean }>()
  const icons: Record<string, Component> = { ...capabilityIcons, 向量: Share }
</script>

<style scoped>
  .model-tags {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
  }

  .capability-tag {
    display: inline-flex;
    gap: 4px;
    align-items: center;
    vertical-align: middle;
  }
</style>
