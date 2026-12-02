<template>
  <ElForm v-if="current" class="brain-settings" label-position="top" @submit.prevent>
    <ElFormItem label="大脑 Brain">
      <ElSelect
        :model-value="current.modelId"
        placeholder="选择模型"
        filterable
        aria-label="大脑模型"
        @update:model-value="setModel"
      >
        <ElOption v-for="model in models" :key="model.id" :value="model.id" :label="model.name" />
      </ElSelect>
    </ElFormItem>
    <ElFormItem label="知识库">
      <ElSelect
        :model-value="current.knowledgeIds"
        multiple
        filterable
        placeholder="选择知识库"
        aria-label="知识库"
        @update:model-value="setKnowledge"
      >
        <ElOption
          v-for="base in knowledgeBases"
          :key="base.id"
          :value="base.id"
          :label="base.name"
        />
      </ElSelect>
    </ElFormItem>
    <p class="save-hint">修改自动保存到该数字人的所有场景，发布后生效。</p>
  </ElForm>
</template>

<script setup lang="ts">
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
  const knowledgeBases = computed(() =>
    aiState.knowledge.filter((base) => base.status === 'enabled')
  )

  function setModel(id: number) {
    for (const scene of scenes.value) scene.modelId = id
  }
  function setKnowledge(ids: number[]) {
    for (const scene of scenes.value) scene.knowledgeIds = [...ids]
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
