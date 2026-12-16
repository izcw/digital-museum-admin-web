<template>
  <span class="inline-flex shrink-0 align-middle">
    <ElAvatar
      class="shrink-0"
      :size="size"
      :src="user.avatar || undefined"
      :alt="uiText('用户头像')"
      :aria-label="uiText('用户头像')"
      role="img"
    >
      {{ initial }}
    </ElAvatar>
  </span>
</template>

<script setup lang="ts">
  import { uiText } from '@/locales/labels'

  const props = withDefaults(
    defineProps<{
      user: { nickName?: string; avatar?: string | null }
      size?: number
    }>(),
    { size: 32 }
  )

  const initial = computed(
    () => Array.from(props.user.nickName?.trim() || '')[0]?.toUpperCase() || '?'
  )
</script>
