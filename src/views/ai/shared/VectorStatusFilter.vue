<template>
  <ElSelect v-model="selected" :aria-label="uiText('筛选向量状态')" style="width: 145px">
    <ElOption :label="uiText('全部向量状态')" value="all" />
    <ElOption :label="uiText('待向量化')" value="pending" />
    <ElOption v-if="showChanged" :label="uiText('内容已修改')" value="changed" />
    <ElOption :label="uiText('向量化中')" value="processing" />
    <ElOption :label="uiText('已向量化')" value="ready" />
    <ElOption :label="uiText('向量化失败')" value="failed" />
    <ElOption :label="uiText('已跳过')" value="skipped" />
    <ElOption :label="uiText('状态读取失败')" value="unavailable" />
  </ElSelect>
</template>

<script setup lang="ts">
  import { uiText } from '@/locales/labels'
  defineProps<{ showChanged?: boolean }>()
  const selected = defineModel<string>({ required: true })
</script>
