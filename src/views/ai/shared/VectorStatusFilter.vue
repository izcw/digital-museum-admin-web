<template>
  <ElSelect v-model="selected" aria-label="筛选向量状态" style="width: 145px">
    <ElOption label="全部向量状态" value="all" />
    <ElOption label="待向量化" value="pending" />
    <ElOption v-if="showChanged" label="内容已修改" value="changed" />
    <ElOption label="向量化中" value="processing" />
    <ElOption label="已向量化" value="ready" />
    <ElOption label="向量化失败" value="failed" />
    <ElOption label="已跳过" value="skipped" />
    <ElOption label="状态读取失败" value="unavailable" />
  </ElSelect>
</template>

<script setup lang="ts">
  defineProps<{ showChanged?: boolean }>()
  const selected = defineModel<string>({ required: true })
</script>
