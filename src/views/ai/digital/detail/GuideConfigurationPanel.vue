<template>
  <ElForm v-if="current" class="brain-settings" label-position="top" @submit.prevent>
    <ElFormItem :label="uiText('大脑 Brain')">
      <ElSelect
        :model-value="current.modelId"
        :placeholder="uiText('选择模型')"
        filterable
        :aria-label="uiText('大脑模型')"
        @update:model-value="setModel"
      >
        <ElOption v-for="model in models" :key="model.id" :value="model.id" :label="model.name" />
      </ElSelect>
    </ElFormItem>
    <p class="save-hint">{{
      uiText(
        '模型设置自动保存，发布后生效。所有数字人共享已向量化的资料，包括已启用的知识库和已发布的藏品。'
      )
    }}</p>
  </ElForm>
</template>

<script setup lang="ts">
  import { uiText } from '@/locales/labels'
  import { computed } from 'vue'
  import { aiState } from '../../shared/ai-store'
  import { guideConfiguration } from '../../shared/scene-store'

  const props = defineProps<{ guideId: string }>()
  const scenes = computed(() => guideConfiguration(props.guideId).scenes)
  const current = computed(
    () => scenes.value.find((scene) => scene.id === 'home') ?? scenes.value[0]
  )
  const models = computed(() =>
    aiState.models.filter((model) => model.status === 'enabled' && model.purpose === 'chat')
  )
  function setModel(id: number) {
    for (const scene of scenes.value) scene.modelId = id
  }
</script>

<style scoped>
  .brain-settings {
    display: grid;
    gap: var(--guide-section-gap, 20px);
    min-width: 0;
    margin-top: var(--guide-section-gap, 20px);
  }

  .brain-settings :deep(.el-form-item) {
    min-width: 0;
    margin: 0;
  }

  .brain-settings :deep(.el-form-item__label) {
    margin-bottom: 8px;
    font-size: var(--guide-label-size, 14px);
    font-weight: 600;
    color: var(--el-text-color-primary);
  }

  .brain-settings :deep(.el-select) {
    width: 100%;
  }

  .save-hint {
    padding-top: 12px;
    margin: 0;
    font-size: 13px;
    line-height: 1.6;
    color: var(--el-text-color-secondary);
    border-top: 1px solid var(--el-border-color-lighter);
  }
</style>
