<template>
  <ElCard class="art-full-height">
    <ElEmpty :description="uiText('{0}功能建设中', title)">
      <p class="mb-5 text-sm text-gray-500">{{ uiText('该功能已规划，业务页面尚未上线。') }}</p>
      <ElButton @click="router.back()">{{ uiText('返回上一页') }}</ElButton>
    </ElEmpty>
  </ElCard>
</template>

<script setup lang="ts">
  import { uiText } from '@/locales/labels'
  import { computed } from 'vue'
  import { useRoute, useRouter } from 'vue-router'
  const route = useRoute()
  const router = useRouter()
  const title = computed(() => uiText(String(route.meta.title || uiText('当前'))))
</script>
