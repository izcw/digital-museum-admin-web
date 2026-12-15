<template>
  <ArtSearchBar
    ref="searchBarRef"
    v-model="formData"
    :items="formItems"
    @reset="handleReset"
    @search="handleSearch"
  />
</template>

<script setup lang="ts">
  import { uiText } from '@/locales/labels'
  import type { LlmSearchParams } from '../types'

  interface Props {
    modelValue: LlmSearchParams
  }

  const props = defineProps<Props>()
  const emit = defineEmits<{
    (e: 'update:modelValue', value: LlmSearchParams): void
    (e: 'search', params: LlmSearchParams): void
    (e: 'reset'): void
  }>()

  const searchBarRef = ref()
  const formData = computed({
    get: () => props.modelValue,
    set: (value) => emit('update:modelValue', value)
  })

  const formItems = computed(() => [
    {
      label: uiText('模型标识'),
      key: 'model',
      type: 'input',
      props: { placeholder: uiText('请输入模型标识'), clearable: true }
    },
    {
      label: uiText('状态'),
      key: 'status',
      type: 'select',
      props: {
        placeholder: uiText('请选择状态'),
        clearable: true,
        options: [
          { label: uiText('启用'), value: 'enabled' },
          { label: uiText('停用'), value: 'disabled' }
        ]
      }
    }
  ])

  const handleReset = () => emit('reset')

  const handleSearch = async (params: LlmSearchParams) => {
    await searchBarRef.value?.validate()
    emit('search', params)
  }
</script>
