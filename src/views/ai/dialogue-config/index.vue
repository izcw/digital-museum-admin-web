<template>
  <section class="dialogue-config art-full-height" :aria-label="uiText('对话配置')">
    <ElTabs
      v-if="activeTab"
      v-model="activeTab"
      class="dialogue-tabs"
      :aria-label="uiText('对话配置')"
    >
      <ElTabPane v-if="tabs.includes('rules')" name="rules" :label="uiText('回答规则')" lazy>
        <AiResourceManager kind="prompt" />
      </ElTabPane>
      <ElTabPane v-if="tabs.includes('scripts')" name="scripts" :label="uiText('场景话术')" lazy>
        <AiResourceManager kind="script" />
      </ElTabPane>
    </ElTabs>
  </section>
</template>

<script setup lang="ts">
  import { uiText } from '@/locales/labels'
  import { computed, watch } from 'vue'
  import { useRoute, useRouter } from 'vue-router'
  import type { DialogueTab } from '@/types/router'
  import AiResourceManager from '../shared/AiResourceManager.vue'

  defineOptions({ name: 'AiDialogueConfig' })
  const route = useRoute()
  const router = useRouter()
  const tabs = computed(() => (route.meta.dialogueTabs || []) as DialogueTab[])
  const activeTab = computed({
    get: () => tabs.value.find((tab) => tab === route.query.tab) ?? tabs.value[0],
    set: (tab: DialogueTab) => {
      if (tabs.value.includes(tab)) {
        void router.push({
          name: 'AiDialogueConfig',
          query: { ...route.query, tab },
          hash: route.hash
        })
      }
    }
  })

  watch(
    () => [route.name, route.query.tab, activeTab.value],
    () => {
      if (
        route.name === 'AiDialogueConfig' &&
        route.query.tab !== undefined &&
        activeTab.value &&
        route.query.tab !== activeTab.value
      ) {
        void router.replace({ query: { ...route.query, tab: activeTab.value }, hash: route.hash })
      }
    },
    { immediate: true }
  )
</script>

<style scoped>
  .dialogue-tabs,
  .dialogue-tabs :deep(.el-tabs__content),
  .dialogue-tabs :deep(.el-tab-pane),
  .dialogue-tabs :deep(.art-full-height) {
    height: 100%;
    min-height: 0;
  }

  .dialogue-tabs > :deep(.el-tabs__header) {
    padding-inline: 16px;
    margin-bottom: 14px;
    background: var(--el-bg-color);
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 8px;
  }

  .dialogue-tabs :deep(.el-tabs__nav-wrap::after) {
    display: none;
  }

  .dialogue-tabs :deep(.el-tab-pane) {
    overflow: auto;
  }

  @media (width <= 640px) {
    .dialogue-tabs,
    .dialogue-tabs :deep(.el-tabs__content),
    .dialogue-tabs :deep(.el-tab-pane),
    .dialogue-tabs :deep(.art-full-height) {
      height: auto;
    }
  }
</style>
