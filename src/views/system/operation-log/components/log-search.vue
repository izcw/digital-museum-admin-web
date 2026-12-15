<template>
  <ArtSearchBar
    ref="searchBarRef"
    v-model="formData"
    :items="formItems"
    :rules="{}"
    @reset="emit('reset')"
    @search="handleSearch"
  />
</template>

<script setup lang="ts">
  import { uiText } from '@/locales/labels'
  type SearchForm = Api.SystemManage.OperationLogSearchParams & { daterange?: string[] }

  const props = defineProps<{ modelValue: SearchForm }>()
  const emit = defineEmits<{
    (e: 'update:modelValue', value: SearchForm): void
    (e: 'search', value: SearchForm): void
    (e: 'reset'): void
  }>()
  const searchBarRef = ref()
  const formData = computed({
    get: () => props.modelValue,
    set: (value) => emit('update:modelValue', value)
  })
  const formItems = computed(() => [
    {
      label: uiText('关键字'),
      key: 'keyword',
      type: 'input',
      placeholder: uiText('日志编号或操作人员'),
      clearable: true
    },
    {
      label: uiText('系统模块'),
      key: 'module',
      type: 'input',
      placeholder: uiText('请输入系统模块'),
      clearable: true
    },
    {
      label: uiText('操作类型'),
      key: 'operationType',
      type: 'select',
      props: {
        clearable: true,
        placeholder: uiText('全部类型'),
        options: [
          { label: uiText('查询'), value: 'QUERY' },
          { label: uiText('新增'), value: 'CREATE' },
          { label: uiText('修改'), value: 'UPDATE' },
          { label: uiText('删除'), value: 'DELETE' },
          { label: uiText('导出'), value: 'EXPORT' },
          { label: uiText('其他'), value: 'OTHER' }
        ]
      }
    },
    {
      label: uiText('状态'),
      key: 'status',
      type: 'select',
      props: {
        clearable: true,
        placeholder: uiText('全部状态'),
        options: [
          { label: uiText('成功'), value: 'success' },
          { label: uiText('失败'), value: 'failure' }
        ]
      }
    },
    {
      label: uiText('操作日期'),
      key: 'daterange',
      type: 'datetime',
      props: {
        style: { width: '100%' },
        type: 'daterange',
        rangeSeparator: uiText('至'),
        startPlaceholder: uiText('开始日期'),
        endPlaceholder: uiText('结束日期'),
        valueFormat: 'YYYY-MM-DD'
      }
    }
  ])

  const handleSearch = async (value: SearchForm) => {
    await searchBarRef.value?.validate()
    emit('search', value)
  }
</script>
